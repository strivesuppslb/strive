# Strive — Agent Guide

Strive is a multi-brand supplements e-commerce storefront (black & lime aesthetic) built as a `pnpm` workspace monorepo with **Next.js 16 (App Router + Turbopack)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Supabase** (Postgres, Auth, Storage).

Customers can browse without an account and sign in or register at checkout. Payments are **cash on delivery (`cash`)** or **bank transfer (`transfer`)** — the site never charges cards.

## Documentation Map

- `AGENTS.md` (this file) — Quick orientation, commands, invariants, and gotchas.
- `apps/strive/AGENTS.md` — Next.js 16 framework notice (auto-maintained by `next dev`; keep its marker block intact).
- `docs/architecture.md` — Full route map, package exports, data/auth/checkout/image flows, and styling tokens.
- `docs/database.md` — Supabase Postgres schema, migrations, RLS policies, `private.*` / `public.*` RPCs, and storage bucket rules.
- `docs/env.md` — Environment variables, Supabase auth settings, and Magic Link template.

## Workspace Layout

```text
apps/strive/          Next.js 16 storefront app (routes, brand copy, CSS theme, preview catalog)
packages/commerce/    @repo/commerce — shared domain types and pure pricing/cart/formatting helpers
packages/platform/    @repo/platform — Supabase clients, proxy session refresh, data queries, Server Actions, image pipeline, cart/auth UI
packages/dashboard/   @repo/dashboard — shared admin dashboard UI components and theme CSS
supabase/migrations/  Imperative SQL migrations (run in timestamp order)
docs/                 Architecture, database, and environment guides
```

**Separation of concerns:** Keep multi-brand business logic, data fetching, Server Actions, and admin UI in `packages/*`. Keep Strive-specific layout, copy, brand assets, preview fallback data, and styling in `apps/strive`.

## Commands & Local Setup

- **Runtime:** Node.js `26.x` LTS (matches Vercel), `pnpm` (`packageManager: pnpm@12.5.1`).
- **Environment file:** `apps/strive/.env.local` (copy from `.env.example`). **Next.js does not read a `.env` file at the repo root.**
- **Install:** `pnpm install` *(on Windows, Developer Mode must be enabled so `pnpm` can create symlinks)*
- **Dev server:** `pnpm dev` → `http://localhost:3000` (admin at `/dashboard`)
- **Production build:** `pnpm build`
- **Lint:** `pnpm lint`

Without Supabase env vars, the storefront falls back to a local preview catalog registered in `apps/strive/src/lib/data.ts` (`apps/strive/src/lib/catalog.ts`) and disables checkout/admin actions.

## Critical Conventions & Gotchas

1. **Next.js 16 `proxy.ts`, not `middleware.ts`:**
   - Session refresh lives in `apps/strive/src/proxy.ts` → `updateSession()` in `packages/platform/src/proxy.ts`, using `supabase.auth.getClaims()`.
   - Before using unfamiliar Next.js 16 APIs, check `apps/strive/node_modules/next/dist/docs/`.

2. **Multi-brand scoping:**
   - The active store is resolved via `NEXT_PUBLIC_BRAND_SLUG` (default `"strive"` in `packages/platform/src/config.ts`).
   - All product, catalog, order, and storage operations are scoped by `brand_id`.

3. **Security & Auth invariants:**
   - **Never trust JWT `user_metadata` for roles.** Roles (`customer` | `admin`) live exclusively in `public.profiles`.
   - DB constraint `profiles_admin_has_brand` enforces: admins always have `brand_id IS NOT NULL`; customers always have `brand_id IS NULL`.
   - **Never expose `SUPABASE_SERVICE_ROLE_KEY`** in any `NEXT_PUBLIC_*` variable or client bundle. It is server-only (`packages/platform/src/supabase/admin.ts`) and required for customer self-registration (`registerCustomer`) and admin user creation/deletion (`createUser`, `deleteUser`).
   - Privileged DB mutations run through `SECURITY DEFINER` functions in the `private` schema wrapped by `SECURITY INVOKER` functions in `public` (`place_order`, `set_staff_role`, `rename_user`, `update_brand_copy`, `attach_customer`, `mark_email_verified`).

4. **Pricing & Option Parity (TypeScript ↔ SQL):**
   - Product option pricing is evaluated in BOTH `optionPriceCents()` (`packages/commerce/src/index.ts`) and `private.place_order()` (`supabase/migrations/20261016231500_option_prices.sql`).
   - Rule: if one or more selected option values have `price_cents` set, the unit price is the **sum** of those option prices; otherwise it falls back to `products.price_cents`. Always keep TypeScript and SQL logic in sync.

5. **Image Uploads (`sharp` + Supabase Storage):**
   - `apps/strive/next.config.ts` sets `serverExternalPackages: ["sharp"]` and `experimental.serverActions.bodySizeLimit: "8mb"`.
   - Uploaded product and catalog-term images are processed by `packages/platform/src/images.ts` into WebP (`<= 1600x1600`, quality 78) and uploaded to the `catalog` bucket under `<brandId>/{products|lists}/<uuid>.webp` (bucket enforces `image/webp` and 2 MB max; RLS enforces `<brandId>` folder admin ownership).

6. **Dynamic Rendering & Revalidation:**
   - Both `apps/strive/src/app/(store)/layout.tsx` and `apps/strive/src/app/dashboard/layout.tsx` export `dynamic = "force-dynamic"`.
   - Admin mutations in `packages/platform/src/actions/admin.ts` call `revalidatePath(...)` for affected storefront and dashboard routes.

7. **Flexible Catalog Model:**
   - Storefront navigation, home page sections, and `/shop` query-string filters (`?groupSlug=termSlug`) are driven dynamically by `catalog_groups` → `catalog_terms` ↔ `product_terms` (introduced in `20261016223000_flexible_catalog.sql`), superseding the earlier `categories` and `catalog_brands` tables.

8. **Deployment (Vercel):**
   - Vercel project **Root Directory** is `apps/strive`, Node.js `26.x`.
   - Pushing to `main` automatically triggers a Vercel production build.
   - Required Vercel env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_BRAND_SLUG=strive`.
