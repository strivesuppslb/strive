create table public.categories (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  name text not null,
  slug text not null,
  created_at timestamptz not null default now(),
  constraint categories_name_length check (char_length(btrim(name)) between 1 and 60),
  constraint categories_slug_unique unique (brand_id, slug)
);

create table public.catalog_brands (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  name text not null,
  slug text not null,
  created_at timestamptz not null default now(),
  constraint catalog_brands_name_length check (char_length(btrim(name)) between 1 and 60),
  constraint catalog_brands_slug_unique unique (brand_id, slug)
);

create table public.option_groups (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint option_groups_name_length check (char_length(btrim(name)) between 1 and 40),
  constraint option_groups_name_unique unique (brand_id, name)
);

create table public.option_values (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.option_groups (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint option_values_name_length check (char_length(btrim(name)) between 1 and 40),
  constraint option_values_name_unique unique (group_id, name)
);

alter table public.products
  add column category_id uuid references public.categories (id) on delete set null,
  add column catalog_brand_id uuid references public.catalog_brands (id) on delete set null;

create table public.product_option_values (
  product_id uuid not null references public.products (id) on delete cascade,
  value_id uuid not null references public.option_values (id) on delete cascade,
  primary key (product_id, value_id)
);

alter table public.order_items
  add column options jsonb not null default '[]'::jsonb;

create index categories_brand_id_idx on public.categories (brand_id);
create index catalog_brands_brand_id_idx on public.catalog_brands (brand_id);
create index option_groups_brand_id_idx on public.option_groups (brand_id);
create index option_values_group_id_idx on public.option_values (group_id);
create index products_category_id_idx on public.products (category_id);
create index products_catalog_brand_id_idx on public.products (catalog_brand_id);
create index product_option_values_value_id_idx on public.product_option_values (value_id);

insert into public.categories (brand_id, name, slug)
select distinct
  products.brand_id,
  btrim(products.category),
  left(
    trim(both '-' from lower(regexp_replace(btrim(products.category), '[^a-zA-Z0-9]+', '-', 'g'))),
    80
  )
from public.products
where btrim(products.category) <> ''
on conflict (brand_id, slug) do nothing;

update public.products
set category_id = categories.id
from public.categories
where categories.brand_id = products.brand_id
  and categories.name = btrim(products.category);

insert into public.catalog_brands (brand_id, name, slug)
select brands.id, seeded.name, seeded.slug
from public.brands
cross join (
  values
    ('Applied Nutrition', 'applied-nutrition'),
    ('Rule One', 'rule-one'),
    ('MuscleTech', 'muscletech')
) as seeded(name, slug)
where brands.slug = 'strive'
on conflict (brand_id, slug) do nothing;

update public.products
set catalog_brand_id = catalog_brands.id
from public.catalog_brands
where catalog_brands.brand_id = products.brand_id
  and (
    (catalog_brands.slug = 'applied-nutrition' and products.name ilike 'applied nutrition%')
    or (catalog_brands.slug = 'rule-one' and products.name ilike 'rule one%')
    or (catalog_brands.slug = 'muscletech' and products.name ilike 'muscletech%')
  );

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
  v_item record;
  v_product public.products%rowtype;
  v_total integer := 0;
  v_lines integer := 0;
  v_expected integer;
  v_options jsonb;
  v_group_count integer;
  v_label text;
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
    from jsonb_array_elements(p_items) as item
    where coalesce((item ->> 'quantity')::integer, 0) < 1
      or (item ->> 'quantity')::integer > 20
  ) or exists (
    select 1
    from (
      select sum((item ->> 'quantity')::integer) as quantity
      from jsonb_array_elements(p_items) as item
      group by item ->> 'productId'
    ) as requested
    where requested.quantity > 20
  ) then
    raise exception 'Invalid quantity';
  end if;

  select count(distinct item ->> 'productId') into v_expected
  from jsonb_array_elements(p_items) as item;

  perform 1
  from public.products
  where brand_id = v_brand.id
    and is_active
    and id in (
      select (item ->> 'productId')::uuid
      from jsonb_array_elements(p_items) as item
    )
  order by id
  for update;

  if (
    select count(*)
    from public.products
    where brand_id = v_brand.id
      and is_active
      and id in (
        select (item ->> 'productId')::uuid
        from jsonb_array_elements(p_items) as item
      )
  ) <> v_expected then
    raise exception 'A product in your cart is no longer available';
  end if;

  if exists (
    select 1
    from public.products
    join (
      select
        (item ->> 'productId')::uuid as product_id,
        sum((item ->> 'quantity')::integer)::integer as quantity
      from jsonb_array_elements(p_items) as item
      group by 1
    ) as requested on requested.product_id = products.id
    where products.stock < requested.quantity
  ) then
    raise exception 'A product does not have enough stock';
  end if;

  insert into public.orders (
    brand_id, user_id, status, payment_method, customer_name, phone, city, address, notes, total_cents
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

  for v_item in
    select item
    from jsonb_array_elements(p_items) as item
  loop
    select * into v_product
    from public.products
    where id = (v_item.item ->> 'productId')::uuid
      and brand_id = v_brand.id
      and is_active;

    v_options := coalesce(v_item.item -> 'options', '[]'::jsonb);
    if jsonb_typeof(v_options) <> 'array' then
      raise exception 'Choose each option';
    end if;

    select count(distinct values.group_id) into v_group_count
    from public.product_option_values as chosen
    join public.option_values as values on values.id = chosen.value_id
    where chosen.product_id = v_product.id;

    if jsonb_array_length(v_options) <> v_group_count then
      raise exception using message = 'Choose each option for ' || v_product.name;
    end if;

    if v_group_count > 0 and exists (
      select 1
      from jsonb_array_elements(v_options) as opt
      group by opt ->> 'group'
      having count(*) <> 1
    ) then
      raise exception using message = 'Choose each option for ' || v_product.name;
    end if;

    if exists (
      select 1
      from jsonb_array_elements(v_options) as opt
      where not exists (
        select 1
        from public.product_option_values as chosen
        join public.option_values as values on values.id = chosen.value_id
        join public.option_groups as groups on groups.id = values.group_id
        where chosen.product_id = v_product.id
          and groups.name = opt ->> 'group'
          and values.name = opt ->> 'value'
      )
    ) then
      raise exception using message = 'That option is not available for ' || v_product.name;
    end if;

    select coalesce(
      jsonb_agg(jsonb_build_object('group', groups.name, 'value', values.name) order by groups.name),
      '[]'::jsonb
    )
    into v_options
    from jsonb_array_elements(coalesce(v_item.item -> 'options', '[]'::jsonb)) as opt
    join public.option_groups as groups
      on groups.brand_id = v_brand.id
      and groups.name = opt ->> 'group'
    join public.option_values as values
      on values.group_id = groups.id
      and values.name = opt ->> 'value';

    select coalesce(string_agg(opt ->> 'group' || ': ' || (opt ->> 'value'), ', ' order by opt ->> 'group'), '')
    into v_label
    from jsonb_array_elements(v_options) as opt;

    insert into public.order_items (
      order_id, product_id, product_name, quantity, unit_price_cents, options
    )
    values (
      v_order_id,
      v_product.id,
      case when v_label = '' then v_product.name else v_product.name || ' (' || v_label || ')' end,
      (v_item.item ->> 'quantity')::integer,
      v_product.price_cents,
      v_options
    );

    v_total := v_total + v_product.price_cents * (v_item.item ->> 'quantity')::integer;
    v_lines := v_lines + 1;
  end loop;

  if v_lines <> jsonb_array_length(p_items) then
    raise exception 'A product in your cart is no longer available';
  end if;

  update public.products
  set stock = stock - requested.quantity
  from (
    select
      (item ->> 'productId')::uuid as product_id,
      sum((item ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as item
    group by 1
  ) as requested
  where products.id = requested.product_id;

  update public.orders
  set total_cents = v_total
  where id = v_order_id;

  insert into public.brand_customers (brand_id, user_id)
  values (v_brand.id, v_uid)
  on conflict do nothing;

  return v_order_id;
end;
$$;

alter table public.categories enable row level security;
alter table public.catalog_brands enable row level security;
alter table public.option_groups enable row level security;
alter table public.option_values enable row level security;
alter table public.product_option_values enable row level security;

revoke all on public.categories from anon, authenticated;
revoke all on public.catalog_brands from anon, authenticated;
revoke all on public.option_groups from anon, authenticated;
revoke all on public.option_values from anon, authenticated;
revoke all on public.product_option_values from anon, authenticated;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant select on public.catalog_brands to anon, authenticated;
grant insert, update, delete on public.catalog_brands to authenticated;
grant select on public.option_groups to anon, authenticated;
grant insert, update, delete on public.option_groups to authenticated;
grant select on public.option_values to anon, authenticated;
grant insert, update, delete on public.option_values to authenticated;
grant select on public.product_option_values to anon, authenticated;
grant insert, delete on public.product_option_values to authenticated;

create policy categories_read on public.categories
for select to anon, authenticated
using (true);

create policy categories_admin on public.categories
for all to authenticated
using ((select private.is_admin_of(brand_id)))
with check ((select private.is_admin_of(brand_id)));

create policy catalog_brands_read on public.catalog_brands
for select to anon, authenticated
using (true);

create policy catalog_brands_admin on public.catalog_brands
for all to authenticated
using ((select private.is_admin_of(brand_id)))
with check ((select private.is_admin_of(brand_id)));

create policy option_groups_read on public.option_groups
for select to anon, authenticated
using (true);

create policy option_groups_admin on public.option_groups
for all to authenticated
using ((select private.is_admin_of(brand_id)))
with check ((select private.is_admin_of(brand_id)));

create policy option_values_read on public.option_values
for select to anon, authenticated
using (true);

create policy option_values_admin on public.option_values
for all to authenticated
using (
  exists (
    select 1
    from public.option_groups
    where option_groups.id = option_values.group_id
      and (select private.is_admin_of(option_groups.brand_id))
  )
)
with check (
  exists (
    select 1
    from public.option_groups
    where option_groups.id = option_values.group_id
      and (select private.is_admin_of(option_groups.brand_id))
  )
);

create policy product_option_values_read on public.product_option_values
for select to anon, authenticated
using (true);

create policy product_option_values_admin on public.product_option_values
for all to authenticated
using (
  exists (
    select 1
    from public.products
    where products.id = product_option_values.product_id
      and (select private.is_admin_of(products.brand_id))
  )
)
with check (
  exists (
    select 1
    from public.products
    where products.id = product_option_values.product_id
      and (select private.is_admin_of(products.brand_id))
  )
);
