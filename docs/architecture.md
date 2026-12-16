# Architecture Guide

This document maps the routes, workspace packages, core data flows, and styling system of the Strive monorepo.

## 1. Workspace Packages

### `@repo/commerce` (`packages/commerce/src/index.ts`)
Pure TypeScript domain types and helper functions with zero framework dependencies:
- **Types:** `Brand`, `Product`, `ProductOptionGroup`, `ProductOptionChoice`, `ProductOptionPrice`, `SelectedOption`, `CatalogGroup`, `CatalogTerm`, `ProductTerm`, `StoreOptionGroup`, `CartLine`, `Profile`, `StoreOrder`, `OrderItem`, `PaymentMethod` (`"cash" | "transfer"`), `OrderStatus` (`"pending" | "confirmed" | "fulfilled" | "cancelled"`), `UserRole` (`"customer" | "admin"`).
- **Helpers:**
  - `optionPriceCents(baseCents, groups, selected)` — Sums `priceCents` of selected priced options, or returns `baseCents` if none are priced.
  - `cartLineKey(productId, options)` — Canonical deduplication key for cart lines with options.
  - `optionLabel(options)` — Human-readable option summary (`Group: Value, ...`).
  - `formatMoney(cents, currency)`, `slugify(value)`, `paymentLabel(method)`, `statusLabel(status)`.

### `@repo/platform` (`packages/platform/src/`)
Shared commerce engine, Supabase clients, Server Actions, and customer auth/cart UI. Key subpath exports:
- `@repo/platform/root` (`root.tsx`) — `<PlatformRoot>` passes public Supabase config & `brandSlug` into client context (`browser-config.tsx`).
- `@repo/platform/config` (`config.ts`) — `brandSlug`, `publishableKey()`, `isSupabaseConfigured()`, `hasServiceRole()`.
- `@repo/platform/browser`, `./server`, `./admin` — Supabase clients (`@supabase/ssr` browser/server clients, service-role admin client).
- `@repo/platform/proxy` (`proxy.ts`) — `updateSession(request)` refreshes Supabase auth cookies via `supabase.auth.getClaims()`.
- `@repo/platform/data` (`data.ts`) — Server-side read queries: `getBrand`, `getCatalogGroups`, `getOptionGroups`, `getProducts`, `getProduct`, `getProductById`, `getSessionProfile`, `getOrder`, `getMyOrders`, `getBrandOrders`, `getBrandUsers`.
- `@repo/platform/preview` (`preview.ts`) — Registry for preview fallback catalog when Supabase is not configured.
- `@repo/platform/cart` (`cart.tsx`) — Client `CartProvider` + `useCart()` persisted in `window.localStorage` under `cart:<brandSlug>` (max quantity 20 per line).
- `@repo/platform/actions/store` (`actions/store.ts`) — `placeOrder` Server Action calling Supabase RPC `place_order`.
- `@repo/platform/actions/admin` (`actions/admin.ts`) — Admin-gated Server Actions (`assertAdmin()`): `saveProduct`, `deleteProduct`, `createCatalogGroup`, `deleteCatalogGroup`, `createCatalogTerm`, `setTermImage`, `deleteCatalogTerm`, `setTermFeatured`, `createOptionGroup`, `deleteOptionGroup`, `createOptionValue`, `deleteOptionValue`, `renameUser`, `setUserRole`, `createUser`, `deleteUser`, `updateOrderStatus`, `updateBrandCopy`.
- `@repo/platform/actions/auth` (`actions/auth.ts`) — `registerCustomer` (uses service-role `admin.auth.admin.createUser` with `email_confirm: true` so customers can order immediately, then signs them in).
- `@repo/platform/actions/account` (`actions/account.ts`) — `updateMyName`, `updateMyPassword`.
- `@repo/platform/auth-callback` (`auth-callback.ts`) — `finishAuthCallback(request)` handles email verification / OAuth callback and calls `mark_email_verified`.
- `images.ts` (internal to platform) — `imageFromForm()` converts uploaded images (`<= 8 MB`) via `sharp` to WebP (`<= 1600x1600`, quality 78), uploads to Supabase Storage bucket `catalog`, and cleans up replaced images.
- Customer UI exports: `account-screen.tsx`, `account-nav.tsx`, `customer-auth.tsx`, `reset-password.tsx`, `phone-field.tsx`, `menu-search.tsx`, `menu-dropdowns.tsx`, `send-verification.ts`, `email-link.ts`.

### `@repo/dashboard` (`packages/dashboard/src/`)
Shared client components for the admin console (`@repo/dashboard` and `@repo/dashboard/theme.css`):
- `DashboardShell`, `Icon`, `ProductForm`, `ProductTable`, `DeleteProductButton`, `CatalogManager`, `BrandSettingsForm`, `OrderTable`, `UserManager`.

### `apps/strive`
Strive-specific Next.js 16 app:
- `src/lib/data.ts` — Registers Strive's preview fallback catalog (`src/lib/catalog.ts`) with `@repo/platform/preview` and re-exports `@repo/platform/data`.
- `src/lib/houses.ts` — Helper constants/filters for fallback brand showcase on the home page.
- `src/components/` — Storefront UI (`site-header.tsx`, `site-footer.tsx`, `product-card.tsx`, `shop-browser.tsx`, `add-to-cart.tsx`, `cart-view.tsx`, `checkout-form.tsx`, `cart-provider.tsx`, `dashboard-frame.tsx`, `dashboard-login.tsx`, `mark.tsx`).

---

## 2. Route Map (`apps/strive/src/app/`)

All storefront and dashboard layouts use `export const dynamic = "force-dynamic"`.

### Storefront (`(store)/layout.tsx`)
Wraps routes in `CartProvider`, `SiteHeader` (with live product search + dynamic dropdown menus built from `catalog_groups`), optional preview banner, and `SiteFooter`:

| Route | File | Access | Purpose |
| --- | --- | --- | --- |
| `/` | `(store)/page.tsx` | Public | Hero, spotlight product, marquee, brand banner, featured catalog groups/terms, featured products, brand editorial |
| `/shop` | `(store)/shop/page.tsx` | Public | Full filterable catalog; accepts dynamic query params matching `catalog_groups.slug=catalog_terms.slug` |
| `/product/[slug]` | `(store)/product/[slug]/page.tsx` | Public | Product detail, option group selectors with live option-based price updates, Add to Cart |
| `/cart` | `(store)/cart/page.tsx` | Public | Cart line management (localStorage) and checkout CTA |
| `/checkout` | `(store)/checkout/page.tsx` | Public (sign-in prompt inline) | Inline customer sign-in/sign-up + shipping details + `cash` / `transfer` payment selection → `placeOrder` |
| `/orders/[id]` | `(store)/orders/[id]/page.tsx` | Owner or Brand Admin | Order receipt, line items, status, and transfer instructions (for `transfer` orders) |
| `/account` | `(store)/account/page.tsx` | Authenticated | Customer profile (name, password, email verification) and order history |
| `/account/reset` | `(store)/account/reset/page.tsx` | Public (reset token) | Password reset screen |
| `/auth/callback` | `auth/callback/route.ts` | Public | GET route handler calling `finishAuthCallback(request)` |

### Admin Dashboard (`dashboard/layout.tsx`)
Checks `isSupabaseConfigured()`, `getSessionProfile()`, and `profile.role === "admin" && profile.brandId === brand.id`. Renders `DashboardLogin` if unauthenticated or non-admin:

| Route | File | Purpose |
| --- | --- | --- |
| `/dashboard` | `dashboard/page.tsx` | Store overview metrics & brand copy / transfer instructions settings |
| `/dashboard/products` | `dashboard/products/page.tsx` | List active and hidden products (`getProducts({ includeHidden: true })`) |
| `/dashboard/products/new` | `dashboard/products/new/page.tsx` | Create a new product with terms, options, option prices, and image upload |
| `/dashboard/products/[id]` | `dashboard/products/[id]/page.tsx` | Edit or delete an existing product |
| `/dashboard/catalog` | `dashboard/catalog/page.tsx` | Manage `catalog_groups`, `catalog_terms` (featured flag + images), `option_groups`, and `option_values` |
| `/dashboard/orders` | `dashboard/orders/page.tsx` | View all brand orders and update `OrderStatus` |
| `/dashboard/users` | `dashboard/users/page.tsx` | View brand staff & customers, rename users, toggle admin role, create/delete accounts (requires `SUPABASE_SERVICE_ROLE_KEY`) |

---

## 3. Core Flows

### Checkout & Order Placement
1. Customer adds items to cart (`localStorage` key `cart:strive`) with any required product option selections.
2. At `/checkout`, if not signed in, the customer signs in or registers via `registerCustomer` (requires `SUPABASE_SERVICE_ROLE_KEY`).
3. Submitting calls Server Action `placeOrder` (`packages/platform/src/actions/store.ts`) → Supabase RPC `public.place_order` → `private.place_order`.
4. Inside a single Postgres transaction, `private.place_order` validates inputs, locks requested `products` rows (`FOR UPDATE`), verifies active status, stock, and required option selections, computes authoritative unit prices (base price or sum of priced option values), inserts `orders` + `order_items`, decrements `products.stock`, links the user in `brand_customers`, and returns `orderId`.
5. Client clears the cart and redirects to `/orders/[id]`.

### Admin Product & Image Pipeline
1. `saveProduct` (`packages/platform/src/actions/admin.ts`) verifies admin ownership (`assertAdmin`), validates fields and `catalog_terms` brand ownership.
2. `imageFromForm` (`packages/platform/src/images.ts`) converts any uploaded image file (`<= 8 MB`) via `sharp` to WebP (`<= 1600px`, quality 78), uploads to `catalog/<brandId>/products/<uuid>.webp`, and deletes the previous stored object if replaced/cleared.
3. Saves `products`, replaces `product_terms` and `product_option_values` (with optional `price_cents`), and calls `revalidatePath` on storefront and dashboard routes.

---

## 4. Styling & Theme

- Root fonts (`apps/strive/src/app/layout.tsx`): `Barlow_Condensed` (`--font-display-family`) and `Manrope` (`--font-body-family`).
- Stylesheets imported in `apps/strive/src/app/globals.css`:
  - `@import "tailwindcss";` (Tailwind CSS v4 via `@tailwindcss/turbopack` configured in `next.config.ts`)
  - `packages/dashboard/src/theme.css`
  - `packages/platform/src/account.css`
- Storefront CSS tokens (`:root` in `apps/strive/src/app/globals.css`):
  - `--bg: #050505`, `--bg-2: #10120e`, `--lime: #c8ff2c`, `--ink: #f6f4ec`, `--muted: #a7ad9e`, `--line: rgba(246, 244, 236, 0.14)`, `--danger: #ff5c45`.
