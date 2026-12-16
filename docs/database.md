# Database & Security Reference

Strive uses Supabase Postgres with Row Level Security (RLS) enabled on every table in `public` and explicit privilege grants (`revoke all` followed by minimal `grant` statements).

## 1. Migrations (`supabase/migrations/`)

Migrations are imperative SQL files applied in timestamp order:

1. `20261016183000_init.sql` — Core schema (`private` schema, enums, `brands`, `profiles`, `brand_customers`, `products`, `orders`, `order_items`), `on_auth_user_created` trigger, initial RPCs, RLS policies, and seed data for brand `strive` + 8 starter products.
2. `20261016185014_customer_phone_and_email_verification.sql` — Adds `profiles.phone` (E.164 check `^\+[1-9]\d{7,14}$`) and `profiles.email_verified_at`; updates `private.handle_new_user()`; adds `mark_email_verified()` RPC.
3. `20261016191500_catalog_options.sql` — Adds `option_groups`, `option_values`, `product_option_values`, `order_items.options` (`jsonb`), plus legacy `categories` and `catalog_brands` tables; updates `private.place_order` to validate required product options.
4. `20261016223000_flexible_catalog.sql` — Introduces flexible taxonomy (`catalog_groups`, `catalog_terms`, `product_terms`) and `products.featured`; migrates existing categories/brands into `catalog_groups` & `catalog_terms`.
5. `20261016231500_option_prices.sql` — Adds `product_option_values.price_cents` (`null` or `> 0`) and updates `private.place_order` to compute unit price from priced options (sum of priced selected options, else `products.price_cents`).
6. `20261016233000_catalog_images.sql` — Adds `catalog_terms.image_url`, creates/updates public Storage bucket `catalog` (2 MB limit, `image/webp` only), and configures `storage.objects` RLS policies scoped to `<brand_id>/...`.
7. `20261216114500_guest_checkout.sql` — Adds guest checkout columns (`orders.customer_email`, `orders.guest_token`) and RPCs (`place_guest_order`, `get_guest_order`).
8. `20261216164500_customer_addresses.sql` — Adds `public.customer_addresses` (per-user RLS) and `public.save_customer_address(...)` (`SECURITY INVOKER`) for saving and reusing delivery locations at checkout.
9. `20261216171500_promo_codes.sql` — Adds `public.promo_codes` (admin-only RLS), order discount columns (`subtotal_cents`, `discount_cents`, `promo_code`, `promo_discount_percent`), `public.validate_promo_code(...)`, and promo-aware `place_order` / `place_guest_order` RPCs.

> **Note on legacy tables:** `categories` and `catalog_brands` (and `products.category_id` / `products.catalog_brand_id`) were superseded by `catalog_groups` / `catalog_terms` / `product_terms`. The app reads and writes the flexible `catalog_*` tables and keeps `products.category` populated as a display fallback.

---

## 2. Tables & Key Constraints

| Table | Purpose | Key Constraints / Notes |
| --- | --- | --- |
| `public.brands` | Multi-brand store registry | `slug` unique (`^[a-z0-9-]+$`), `name`, `tagline`, `currency`, `transfer_instructions` |
| `public.profiles` | User profile & role | PK references `auth.users(id)` cascade; `role` (`customer` \| `admin`); **`profiles_admin_has_brand`**: admins must have `brand_id IS NOT NULL`, customers must have `brand_id IS NULL`; `phone` E.164 regex; `email_verified_at` |
| `public.brand_customers` | Links customers to brands they ordered from or were created under | Composite PK `(brand_id, user_id)`; controls which customer profiles a brand admin can see |
| `public.products` | Storefront catalog items | Unique `(brand_id, slug)`; `price_cents > 0`; `stock >= 0`; `is_active`; `featured`; `image_url` |
| `public.catalog_groups` | Brand-defined taxonomy groups (e.g. Brand, Category) | Unique `(brand_id, slug)` |
| `public.catalog_terms` | Terms inside a catalog group | Unique `(group_id, slug)`; `featured`; `image_url` |
| `public.product_terms` | Many-to-many join between products and catalog terms | Composite PK `(product_id, term_id)` |
| `public.option_groups` | Selectable product option groups (e.g. Flavor, Size) | Unique `(brand_id, name)` |
| `public.option_values` | Values inside an option group | Unique `(group_id, name)` |
| `public.product_option_values` | Options enabled on a product + optional price override | Composite PK `(product_id, value_id)`; `price_cents` nullable (`> 0` when set) |
| `public.orders` | Customer orders | `status` (`pending` \| `confirmed` \| `fulfilled` \| `cancelled`); `payment_method` (`cash` \| `transfer`); `total_cents >= 0`; `user_id` set null on delete |
| `public.order_items` | Immutable snapshot of ordered lines | `quantity` 1..20; `unit_price_cents > 0`; `product_name` includes formatted option label; `options` JSONB |
| `public.customer_addresses` | Saved customer delivery locations | References `profiles(id)` cascade; `label`, `phone`, `city`, `address`, `notes`, `is_default` (unique partial index per user); strict per-user RLS |
| `public.promo_codes` | Brand-scoped checkout promo codes | Unique `(brand_id, code)` uppercase `^[A-Z0-9_-]{2,40}$`; `discount_percent` 1..100; optional `expires_at`; `is_active`; `usage_count`; admin-only RLS |

---

## 3. Security Model & RPCs

### Pattern: `private` (`SECURITY DEFINER`) + `public` (`SECURITY INVOKER`)
- `private` schema holds privileged helpers and mutations with `set search_path = ''`.
- `public` schema exposes `SECURITY INVOKER` wrapper RPCs callable by `authenticated` users.
- Auth triggers: `on_auth_user_created` (`auth.users` AFTER INSERT) runs `private.handle_new_user()`, which inserts a `customer` row in `public.profiles` using `full_name` and `phone` from `raw_user_meta_data`.

### Functions & RPCs

| Function | Callable By | Behavior |
| --- | --- | --- |
| `private.is_admin_of(target_brand uuid)` | `anon`, `authenticated` (used in RLS) | True iff `auth.uid()` is an `admin` whose `brand_id = target_brand` |
| `private.admin_can_see_profile(target uuid)` | `authenticated` (used in RLS) | True iff `auth.uid()` is a brand admin and `target` is staff of that brand or in `brand_customers` for that brand |
| `public.place_order(...)` | `authenticated` | Validates delivery fields, quantities (1..20 per item & per product), active products, stock (`FOR UPDATE`), and required option selections; calculates option-aware unit prices; creates `orders` + `order_items`; decrements stock; inserts into `brand_customers` |
| `public.set_staff_role(p_user_id, p_role)` | `authenticated` (admin) | Promotes/demotes a visible brand user (`customer` ↔ `admin`); blocks self-demotion |
| `public.rename_user(p_user_id, p_full_name)` | `authenticated` | Updates `profiles.full_name` for self or a visible brand user |
| `public.update_brand_copy(p_brand_slug, p_tagline, p_transfer)` | `authenticated` (admin) | Updates `brands.tagline` (<= 120 chars) and `transfer_instructions` (<= 800 chars) |
| `public.attach_customer(p_brand_slug, p_user_id)` | `authenticated` (admin) | Inserts `(brand_id, user_id)` into `brand_customers` |
| `public.mark_email_verified()` | `authenticated` | Sets `profiles.email_verified_at = coalesce(email_verified_at, now())` for `auth.uid()` |
| `public.save_customer_address(...)` | `authenticated` (`SECURITY INVOKER`) | Deduplicates and saves a delivery address in `public.customer_addresses` under caller's RLS, optionally marking it as default |
| `public.validate_promo_code(p_brand_slug, p_code)` | `anon`, `authenticated` | Validates a single promo code for checkout without exposing the `promo_codes` table |

### Table RLS Summary
- **Public read (`anon`, `authenticated`):** `brands`, active `products` (admins also see inactive products for their brand), `catalog_groups`, `catalog_terms`, `product_terms`, `option_groups`, `option_values`, `product_option_values`.
- **Authenticated self or brand admin read:** `profiles` (`id = auth.uid()` or `admin_can_see_profile`), `orders` & `order_items` (`user_id = auth.uid()` or `is_admin_of(brand_id)`).
- **Brand admin writes:** `products`, `catalog_*`, `option_*`, `product_*` (full CRUD scoped via `is_admin_of`), `orders` (column-limited `UPDATE (status)`), `brands` (column-limited `UPDATE (tagline, transfer_instructions)`).
- **Direct inserts to `orders`, `order_items`, `brand_customers`, `profiles` are revoked** from `anon` and `authenticated`; they must go through the RPCs or trigger.

---

## 4. Storage Bucket (`catalog`)

- **Bucket:** `catalog` (`public = true`, `file_size_limit = 2097152` [2 MB], `allowed_mime_types = ['image/webp']`).
- **Path convention:** `<brand_id>/products/<uuid>.webp` and `<brand_id>/lists/<uuid>.webp`.
- **RLS on `storage.objects`:**
  - `SELECT`: public (`anon`, `authenticated`) for `bucket_id = 'catalog'`.
  - `INSERT` / `UPDATE` / `DELETE`: `authenticated` only when the first path segment is a UUID matching `private.is_admin_of(...)`.

---

## 5. Promoting the First Admin

After signing up normally on the site, promote the user in Supabase SQL Editor (or via Supabase MCP `execute_sql`):

```sql
update public.profiles
set
  role = 'admin',
  brand_id = (select id from public.brands where slug = 'strive')
where email = 'you@example.com';
```
