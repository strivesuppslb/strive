# Strive

A supplements storefront in black and lime, built with Next.js, Supabase, and shared workspace packages for commerce, platform auth/checkout, and the admin dashboard.

People can browse without an account. Checkout asks them to sign in or create one with name, email, and password. Payment is cash on delivery or a bank transfer. The site does not charge cards.

## Layout

- `apps/strive` — Strive's layout, colors, and copy
- `packages/platform` — auth, cart, checkout, products, orders, and users
- `packages/commerce` — shared types
- `packages/dashboard` — the admin UI
- `supabase/migrations` — database schema and migrations

## Local development

```bash
pnpm install
cp .env.example apps/strive/.env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The dashboard is at [http://localhost:3000/dashboard](http://localhost:3000/dashboard).

Without Supabase keys, the shop shows a preview catalog and will not take orders.

## Supabase

1. Create a project.
2. In the SQL editor, run the migrations in `supabase/migrations/` in timestamp order (`20261016183000_init.sql` through `20261016233000_catalog_images.sql`).
3. Turn email confirmation off, allow `/auth/callback` in the redirect URLs, and set the Magic Link template. The exact settings are in `docs/env.md`.
4. Put the project URL, publishable key, and service role key in `apps/strive/.env.local`. The service role key stays on the server. It is required to create or delete users from the dashboard.

Create the first admin after that person signs up (on the dashboard or at checkout):

```sql
update public.profiles
set
  role = 'admin',
  brand_id = (select id from public.brands where slug = 'strive')
where email = 'you@example.com';
```

## Deploy on Vercel

1. Import this repository in Vercel.
2. Set **Root Directory** to `apps/strive`.
3. Add the environment variables from `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_BRAND_SLUG=strive`).
4. Add your Vercel deployment URL + `/auth/callback` to Supabase **Authentication → URL Configuration**.
