-- Multi-brand commerce schema.
-- Roles live on profiles, never in user-editable JWT metadata.
-- Privileged writes go through private functions. Public wrappers are invoker-only.

create schema if not exists private;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, anon;

create type public.user_role as enum ('customer', 'admin');
create type public.payment_method as enum ('cash', 'transfer');
create type public.order_status as enum ('pending', 'confirmed', 'fulfilled', 'cancelled');

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null default '',
  currency text not null default 'USD',
  transfer_instructions text not null default '',
  created_at timestamptz not null default now(),
  constraint brands_slug_format check (slug ~ '^[a-z0-9-]+$')
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role public.user_role not null default 'customer',
  brand_id uuid references public.brands (id),
  created_at timestamptz not null default now(),
  constraint profiles_name_length check (char_length(full_name) between 1 and 80),
  constraint profiles_admin_has_brand check (
    (role = 'admin' and brand_id is not null)
    or (role = 'customer' and brand_id is null)
  )
);

create table public.brand_customers (
  brand_id uuid not null references public.brands (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (brand_id, user_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  name text not null,
  slug text not null,
  description text not null default '',
  price_cents integer not null,
  category text not null default 'General',
  image_url text,
  stock integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint products_price_positive check (price_cents > 0),
  constraint products_stock_nonnegative check (stock >= 0),
  constraint products_slug_unique unique (brand_id, slug)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id),
  user_id uuid references public.profiles (id) on delete set null,
  status public.order_status not null default 'pending',
  payment_method public.payment_method not null,
  customer_name text not null,
  phone text not null,
  city text not null,
  address text not null,
  notes text,
  total_cents integer not null default 0,
  created_at timestamptz not null default now(),
  constraint orders_total_nonnegative check (total_cents >= 0)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity integer not null,
  unit_price_cents integer not null,
  constraint order_items_quantity check (quantity between 1 and 20),
  constraint order_items_price check (unit_price_cents > 0)
);

create index profiles_brand_id_idx on public.profiles (brand_id);
create index brand_customers_user_id_idx on public.brand_customers (user_id);
create index products_brand_active_idx on public.products (brand_id, is_active);
create index orders_brand_created_idx on public.orders (brand_id, created_at desc);
create index orders_user_id_idx on public.orders (user_id);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

create or replace function private.is_admin_of(target_brand uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and brand_id = target_brand
  );
$$;

create or replace function private.admin_can_see_profile(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as me
    where me.id = (select auth.uid())
      and me.role = 'admin'
      and me.brand_id is not null
      and (
        exists (
          select 1
          from public.profiles as staff
          where staff.id = target
            and staff.brand_id = me.brand_id
        )
        or exists (
          select 1
          from public.brand_customers as customers
          where customers.user_id = target
            and customers.brand_id = me.brand_id
        )
      )
  );
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen_name text;
begin
  chosen_name := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, 'customer'), '@', 1),
      'Customer'
    ),
    80
  );

  insert into public.profiles (id, full_name, email, role)
  values (new.id, chosen_name, coalesce(new.email, ''), 'customer');

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

create or replace function private.place_order(
  p_brand_slug text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_brand public.brands%rowtype;
  v_profile public.profiles%rowtype;
  v_order_id uuid;
  v_row record;
  v_total integer := 0;
  v_locked integer := 0;
  v_requested integer;
begin
  if v_uid is null then
    raise exception 'Sign in to place an order';
  end if;

  if p_payment_method not in ('cash', 'transfer') then
    raise exception 'Choose cash or transfer';
  end if;

  if char_length(btrim(coalesce(p_phone, ''))) < 6
    or char_length(btrim(coalesce(p_phone, ''))) > 40
    or char_length(btrim(coalesce(p_city, ''))) < 2
    or char_length(btrim(coalesce(p_city, ''))) > 80
    or char_length(btrim(coalesce(p_address, ''))) < 4
    or char_length(btrim(coalesce(p_address, ''))) > 240
    or char_length(btrim(coalesce(p_notes, ''))) > 500 then
    raise exception 'Check the phone, city, and address';
  end if;

  if jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) < 1
    or jsonb_array_length(p_items) > 30 then
    raise exception 'Add at least one product';
  end if;

  select * into v_brand from public.brands where slug = p_brand_slug;
  if not found then
    raise exception 'Unknown store';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'Profile missing';
  end if;

  if exists (
    select 1
    from (
      select sum((item ->> 'quantity')::integer)::integer as quantity
      from jsonb_array_elements(p_items) as item
      group by (item ->> 'productId')
    ) as requested
    where requested.quantity < 1 or requested.quantity > 20
  ) then
    raise exception 'Invalid quantity';
  end if;

  select count(*) into v_requested
  from (
    select (item ->> 'productId')
    from jsonb_array_elements(p_items) as item
    group by 1
  ) as requested;

  insert into public.orders (
    brand_id,
    user_id,
    status,
    payment_method,
    customer_name,
    phone,
    city,
    address,
    notes,
    total_cents
  )
  values (
    v_brand.id,
    v_uid,
    'pending',
    p_payment_method::public.payment_method,
    v_profile.full_name,
    btrim(p_phone),
    btrim(p_city),
    btrim(p_address),
    nullif(btrim(coalesce(p_notes, '')), ''),
    0
  )
  returning id into v_order_id;

  for v_row in
    select
      products.id,
      products.name,
      products.price_cents,
      products.stock,
      requested.quantity
    from public.products as products
    join (
      select
        (item ->> 'productId')::uuid as product_id,
        sum((item ->> 'quantity')::integer)::integer as quantity
      from jsonb_array_elements(p_items) as item
      group by 1
    ) as requested on requested.product_id = products.id
    where products.brand_id = v_brand.id
      and products.is_active
    order by products.id
    for update of products
  loop
    if v_row.stock < v_row.quantity then
      raise exception using message = v_row.name || ' does not have enough stock';
    end if;

    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      quantity,
      unit_price_cents
    )
    values (
      v_order_id,
      v_row.id,
      v_row.name,
      v_row.quantity,
      v_row.price_cents
    );

    update public.products
    set stock = stock - v_row.quantity
    where id = v_row.id;

    v_total := v_total + (v_row.price_cents * v_row.quantity);
    v_locked := v_locked + 1;
  end loop;

  if v_locked <> v_requested then
    raise exception 'A product in your cart is no longer available';
  end if;

  update public.orders
  set total_cents = v_total
  where id = v_order_id;

  insert into public.brand_customers (brand_id, user_id)
  values (v_brand.id, v_uid)
  on conflict do nothing;

  return v_order_id;
end;
$$;

create or replace function private.set_staff_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.profiles%rowtype;
begin
  if p_role not in ('customer', 'admin') then
    raise exception 'Unknown role';
  end if;

  select * into v_admin
  from public.profiles
  where id = (select auth.uid())
    and role = 'admin'
    and brand_id is not null;

  if not found then
    raise exception 'Not allowed';
  end if;

  if p_user_id = v_admin.id then
    raise exception 'You cannot change your own role';
  end if;

  if not private.admin_can_see_profile(p_user_id) then
    raise exception 'Not allowed';
  end if;

  if p_role = 'admin' then
    update public.profiles
    set role = 'admin', brand_id = v_admin.brand_id
    where id = p_user_id;
  else
    update public.profiles
    set role = 'customer', brand_id = null
    where id = p_user_id;
  end if;
end;
$$;

create or replace function private.rename_user(p_user_id uuid, p_full_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned text := left(btrim(coalesce(p_full_name, '')), 80);
begin
  if char_length(cleaned) < 2 then
    raise exception 'Enter a name';
  end if;

  if p_user_id is distinct from (select auth.uid())
    and not private.admin_can_see_profile(p_user_id) then
    raise exception 'Not allowed';
  end if;

  update public.profiles
  set full_name = cleaned
  where id = p_user_id;
end;
$$;

create or replace function private.update_brand_copy(
  p_brand_slug text,
  p_tagline text,
  p_transfer text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brand_id uuid;
begin
  select id into v_brand_id from public.brands where slug = p_brand_slug;
  if not found or not private.is_admin_of(v_brand_id) then
    raise exception 'Not allowed';
  end if;

  update public.brands
  set
    tagline = left(btrim(coalesce(p_tagline, '')), 120),
    transfer_instructions = left(btrim(coalesce(p_transfer, '')), 800)
  where id = v_brand_id;
end;
$$;

create or replace function private.attach_customer(p_brand_slug text, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brand_id uuid;
begin
  select id into v_brand_id from public.brands where slug = p_brand_slug;
  if not found or not private.is_admin_of(v_brand_id) then
    raise exception 'Not allowed';
  end if;

  insert into public.brand_customers (brand_id, user_id)
  values (v_brand_id, p_user_id)
  on conflict do nothing;
end;
$$;

create or replace function public.place_order(
  p_brand_slug text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return private.place_order(
    p_brand_slug,
    p_phone,
    p_city,
    p_address,
    p_notes,
    p_payment_method,
    p_items
  );
end;
$$;

create or replace function public.set_staff_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.set_staff_role(p_user_id, p_role);
end;
$$;

create or replace function public.rename_user(p_user_id uuid, p_full_name text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.rename_user(p_user_id, p_full_name);
end;
$$;

create or replace function public.update_brand_copy(
  p_brand_slug text,
  p_tagline text,
  p_transfer text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.update_brand_copy(p_brand_slug, p_tagline, p_transfer);
end;
$$;

create or replace function public.attach_customer(p_brand_slug text, p_user_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.attach_customer(p_brand_slug, p_user_id);
end;
$$;

revoke all on function private.is_admin_of(uuid) from public;
revoke all on function private.admin_can_see_profile(uuid) from public;
revoke all on function private.handle_new_user() from public;
revoke all on function private.place_order(text, text, text, text, text, text, jsonb) from public;
revoke all on function private.set_staff_role(uuid, text) from public;
revoke all on function private.rename_user(uuid, text) from public;
revoke all on function private.update_brand_copy(text, text, text) from public;
revoke all on function private.attach_customer(text, uuid) from public;

grant execute on function private.is_admin_of(uuid) to anon, authenticated;
grant execute on function private.admin_can_see_profile(uuid) to authenticated;
grant execute on function private.place_order(text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function private.set_staff_role(uuid, text) to authenticated;
grant execute on function private.rename_user(uuid, text) to authenticated;
grant execute on function private.update_brand_copy(text, text, text) to authenticated;
grant execute on function private.attach_customer(text, uuid) to authenticated;

revoke all on function public.place_order(text, text, text, text, text, text, jsonb) from public;
revoke all on function public.set_staff_role(uuid, text) from public;
revoke all on function public.rename_user(uuid, text) from public;
revoke all on function public.update_brand_copy(text, text, text) from public;
revoke all on function public.attach_customer(text, uuid) from public;

grant execute on function public.place_order(text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.set_staff_role(uuid, text) to authenticated;
grant execute on function public.rename_user(uuid, text) to authenticated;
grant execute on function public.update_brand_copy(text, text, text) to authenticated;
grant execute on function public.attach_customer(text, uuid) to authenticated;

alter table public.brands enable row level security;
alter table public.profiles enable row level security;
alter table public.brand_customers enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.brands from anon, authenticated;
revoke all on public.profiles from anon, authenticated;
revoke all on public.brand_customers from anon, authenticated;
revoke all on public.products from anon, authenticated;
revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;

grant select on public.brands to anon, authenticated;
grant update (tagline, transfer_instructions) on public.brands to authenticated;

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

grant select on public.orders to authenticated;
grant update (status) on public.orders to authenticated;

grant select on public.order_items to authenticated;

create policy brands_read on public.brands
for select to anon, authenticated
using (true);

create policy brands_admin_update on public.brands
for update to authenticated
using ((select private.is_admin_of(id)))
with check ((select private.is_admin_of(id)));

create policy profiles_select on public.profiles
for select to authenticated
using (
  id = (select auth.uid())
  or (select private.admin_can_see_profile(id))
);

create policy profiles_rename_self on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy products_read on public.products
for select to anon, authenticated
using (
  is_active = true
  or (select private.is_admin_of(brand_id))
);

create policy products_insert on public.products
for insert to authenticated
with check ((select private.is_admin_of(brand_id)));

create policy products_update on public.products
for update to authenticated
using ((select private.is_admin_of(brand_id)))
with check ((select private.is_admin_of(brand_id)));

create policy products_delete on public.products
for delete to authenticated
using ((select private.is_admin_of(brand_id)));

create policy orders_select on public.orders
for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin_of(brand_id))
);

create policy orders_status on public.orders
for update to authenticated
using ((select private.is_admin_of(brand_id)))
with check ((select private.is_admin_of(brand_id)));

create policy order_items_select on public.order_items
for select to authenticated
using (
  exists (
    select 1
    from public.orders
    where orders.id = order_items.order_id
      and (
        orders.user_id = (select auth.uid())
        or (select private.is_admin_of(orders.brand_id))
      )
  )
);

insert into public.brands (slug, name, tagline, currency, transfer_instructions)
values (
  'strive',
  'Strive',
  'Fuel the next rep.',
  'USD',
  'Send the order total by transfer, then message @strive.supps with your order number and receipt. We pack the order after the transfer shows. Cash is collected when the order is delivered. This store does not take card payments.'
);

insert into public.products (brand_id, name, slug, description, price_cents, category, stock, is_active)
select
  brands.id,
  catalog.name,
  catalog.slug,
  catalog.description,
  catalog.price_cents,
  catalog.category,
  catalog.stock,
  true
from public.brands
cross join (
  values
    ('Whey Isolate', 'whey-isolate', 'Fast-digesting whey isolate for a post-training shake. 900g.', 6499, 'Protein', 40),
    ('Whey Concentrate', 'whey-concentrate', 'Everyday whey concentrate for hitting a protein target. 2.2kg.', 7999, 'Protein', 30),
    ('Pre-Workout', 'pre-workout', 'A sharp pre-training mix for hard sessions. 30 servings.', 4499, 'Pre-Workout', 36),
    ('Creatine Monohydrate', 'creatine-monohydrate', 'Plain creatine monohydrate. 300g, unflavored.', 2999, 'Creatine', 50),
    ('Essential Aminos', 'essential-aminos', 'EAA powder for intra-workout or between meals. 30 servings.', 3999, 'Aminos', 28),
    ('Daily Multivitamin', 'daily-multivitamin', 'A daily micronutrient base for training weeks. 60 capsules.', 2499, 'Wellness', 45),
    ('Mass Gainer', 'mass-gainer', 'Calories and protein for people who struggle to eat enough. 3kg.', 6999, 'Protein', 18),
    ('Omega-3', 'omega-3', 'Fish oil capsules to cover the basics. 90 softgels.', 2199, 'Wellness', 40)
) as catalog(name, slug, description, price_cents, category, stock)
where brands.slug = 'strive';
