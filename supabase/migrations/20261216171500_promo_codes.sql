-- Promo codes for full-cart percentage discounts with admin CRUD and server-authoritative order totals.

create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  code text not null,
  discount_percent integer not null,
  expires_at timestamptz,
  is_active boolean not null default true,
  usage_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promo_codes_code_format check (code ~ '^[A-Z0-9_-]{2,40}$'),
  constraint promo_codes_discount_range check (discount_percent between 1 and 100),
  constraint promo_codes_usage_nonnegative check (usage_count >= 0),
  constraint promo_codes_brand_code_unique unique (brand_id, code)
);

create index if not exists promo_codes_brand_created_idx
  on public.promo_codes (brand_id, created_at desc);

alter table public.promo_codes enable row level security;

revoke all on public.promo_codes from public, anon, authenticated;
grant select, insert, update, delete on public.promo_codes to authenticated;

drop policy if exists promo_codes_admin_select on public.promo_codes;
create policy promo_codes_admin_select
  on public.promo_codes
  for select
  to authenticated
  using ((select private.is_admin_of(brand_id)));

drop policy if exists promo_codes_admin_insert on public.promo_codes;
create policy promo_codes_admin_insert
  on public.promo_codes
  for insert
  to authenticated
  with check ((select private.is_admin_of(brand_id)));

drop policy if exists promo_codes_admin_update on public.promo_codes;
create policy promo_codes_admin_update
  on public.promo_codes
  for update
  to authenticated
  using ((select private.is_admin_of(brand_id)))
  with check ((select private.is_admin_of(brand_id)));

drop policy if exists promo_codes_admin_delete on public.promo_codes;
create policy promo_codes_admin_delete
  on public.promo_codes
  for delete
  to authenticated
  using ((select private.is_admin_of(brand_id)));

-- Discount snapshot columns on public.orders
alter table public.orders
  add column if not exists subtotal_cents integer,
  add column if not exists discount_cents integer not null default 0,
  add column if not exists promo_code text,
  add column if not exists promo_discount_percent integer;

update public.orders
set subtotal_cents = total_cents
where subtotal_cents is null;

alter table public.orders
  alter column subtotal_cents set default 0,
  alter column subtotal_cents set not null;

alter table public.orders
  drop constraint if exists orders_subtotal_nonnegative,
  drop constraint if exists orders_discount_nonnegative,
  drop constraint if exists orders_promo_percent_range;

alter table public.orders
  add constraint orders_subtotal_nonnegative check (subtotal_cents >= 0),
  add constraint orders_discount_nonnegative check (discount_cents >= 0),
  add constraint orders_promo_percent_range check (
    promo_discount_percent is null or promo_discount_percent between 1 and 100
  );

-- Safe single-code validation RPC for storefront checkout (never exposes the promo_codes table directly).
create or replace function private.validate_promo_code(
  p_brand_slug text,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brand_id uuid;
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_promo public.promo_codes%rowtype;
begin
  if v_code = '' or v_code !~ '^[A-Z0-9_-]{2,40}$' then
    return jsonb_build_object('valid', false, 'error', 'Enter a valid promo code.');
  end if;

  select id into v_brand_id from public.brands where slug = p_brand_slug;
  if not found then
    return jsonb_build_object('valid', false, 'error', 'Unknown store.');
  end if;

  select *
  into v_promo
  from public.promo_codes
  where brand_id = v_brand_id
    and code = v_code;

  if not found then
    return jsonb_build_object('valid', false, 'error', 'Promo code not found.');
  end if;

  if not v_promo.is_active then
    return jsonb_build_object('valid', false, 'error', 'This promo code is no longer active.');
  end if;

  if v_promo.expires_at is not null and v_promo.expires_at <= now() then
    return jsonb_build_object('valid', false, 'error', 'This promo code has expired.');
  end if;

  return jsonb_build_object(
    'valid', true,
    'code', v_promo.code,
    'discountPercent', v_promo.discount_percent,
    'expiresAt', v_promo.expires_at
  );
end;
$$;

create or replace function public.validate_promo_code(
  p_brand_slug text,
  p_code text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return private.validate_promo_code(p_brand_slug, p_code);
end;
$$;

revoke all on function private.validate_promo_code(text, text) from public;
revoke all on function public.validate_promo_code(text, text) from public;
grant execute on function private.validate_promo_code(text, text) to anon, authenticated;
grant execute on function public.validate_promo_code(text, text) to anon, authenticated;

-- Replace order placement functions cleanly to support optional p_promo_code without overload ambiguity.
drop function if exists public.place_order(text, text, text, text, text, text, jsonb);
drop function if exists private.place_order(text, text, text, text, text, text, jsonb);
drop function if exists public.place_guest_order(text, text, text, text, text, text, text, text, jsonb);
drop function if exists private.place_guest_order(text, text, text, text, text, text, text, text, jsonb);
drop function if exists private.create_order_internal(text, uuid, text, text, text, text, text, text, text, jsonb, text);

create or replace function private.create_order_internal(
  p_brand_slug text,
  p_user_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb,
  p_guest_token text,
  p_promo_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_brand public.brands%rowtype;
  v_order_id uuid;
  v_item record;
  v_product public.products%rowtype;
  v_subtotal integer := 0;
  v_discount integer := 0;
  v_final_total integer := 0;
  v_lines integer := 0;
  v_expected integer;
  v_options jsonb;
  v_group_count integer;
  v_label text;
  v_unit_price integer;
  v_priced_count integer;
  v_priced_sum integer;
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_email text := lower(btrim(coalesce(p_customer_email, '')));
  v_promo_input text := upper(btrim(coalesce(p_promo_code, '')));
  v_promo public.promo_codes%rowtype;
  v_applied_code text := null;
  v_applied_percent integer := null;
begin
  if p_payment_method not in ('cash', 'transfer') then
    raise exception 'Choose cash or transfer';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Enter your full name';
  end if;

  if v_email <> '' and (
    char_length(v_email) < 5
    or char_length(v_email) > 160
    or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ) then
    raise exception 'Enter a valid email address';
  end if;

  if p_user_id is null and (v_email = '' or p_guest_token is null) then
    raise exception 'Enter a valid email address';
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

  if v_promo_input <> '' then
    select *
    into v_promo
    from public.promo_codes
    where brand_id = v_brand.id
      and code = v_promo_input
    for update;

    if not found or not v_promo.is_active then
      raise exception 'Promo code is invalid or inactive';
    end if;

    if v_promo.expires_at is not null and v_promo.expires_at <= now() then
      raise exception 'Promo code has expired';
    end if;

    v_applied_code := v_promo.code;
    v_applied_percent := v_promo.discount_percent;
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
    brand_id,
    user_id,
    status,
    payment_method,
    customer_name,
    customer_email,
    guest_token,
    phone,
    city,
    address,
    notes,
    subtotal_cents,
    discount_cents,
    promo_code,
    promo_discount_percent,
    total_cents
  )
  values (
    v_brand.id,
    p_user_id,
    'pending',
    p_payment_method::public.payment_method,
    v_name,
    nullif(v_email, ''),
    p_guest_token,
    btrim(p_phone),
    btrim(p_city),
    btrim(p_address),
    nullif(btrim(coalesce(p_notes, '')), ''),
    0,
    0,
    v_applied_code,
    v_applied_percent,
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

    select count(chosen.price_cents), coalesce(sum(chosen.price_cents), 0)
    into v_priced_count, v_priced_sum
    from jsonb_array_elements(v_options) as opt
    join public.option_groups as groups
      on groups.brand_id = v_brand.id
      and groups.name = opt ->> 'group'
    join public.option_values as values
      on values.group_id = groups.id
      and values.name = opt ->> 'value'
    join public.product_option_values as chosen
      on chosen.product_id = v_product.id
      and chosen.value_id = values.id
      and chosen.price_cents is not null;

    v_unit_price := case when v_priced_count > 0 then v_priced_sum else v_product.price_cents end;

    insert into public.order_items (
      order_id, product_id, product_name, quantity, unit_price_cents, options
    )
    values (
      v_order_id,
      v_product.id,
      case when v_label = '' then v_product.name else v_product.name || ' (' || v_label || ')' end,
      (v_item.item ->> 'quantity')::integer,
      v_unit_price,
      v_options
    );

    v_subtotal := v_subtotal + v_unit_price * (v_item.item ->> 'quantity')::integer;
    v_lines := v_lines + 1;
  end loop;

  if v_lines <> jsonb_array_length(p_items) then
    raise exception 'A product in your cart is no longer available';
  end if;

  if v_applied_percent is not null then
    v_discount := least(v_subtotal, round((v_subtotal::numeric * v_applied_percent::numeric) / 100.0)::integer);
    update public.promo_codes
    set
      usage_count = usage_count + 1,
      updated_at = now()
    where id = v_promo.id;
  end if;

  v_final_total := greatest(0, v_subtotal - v_discount);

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
  set
    subtotal_cents = v_subtotal,
    discount_cents = v_discount,
    total_cents = v_final_total
  where id = v_order_id;

  if p_user_id is not null then
    insert into public.brand_customers (brand_id, user_id)
    values (v_brand.id, p_user_id)
    on conflict do nothing;
  end if;

  return v_order_id;
end;
$$;

create or replace function private.place_order(
  p_brand_slug text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb,
  p_promo_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Sign in to place an order';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'Profile missing';
  end if;

  return private.create_order_internal(
    p_brand_slug,
    v_uid,
    v_profile.full_name,
    v_profile.email,
    p_phone,
    p_city,
    p_address,
    p_notes,
    p_payment_method,
    p_items,
    null,
    p_promo_code
  );
end;
$$;

create or replace function public.place_order(
  p_brand_slug text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb,
  p_promo_code text default null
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
    p_items,
    p_promo_code
  );
end;
$$;

create or replace function private.place_guest_order(
  p_brand_slug text,
  p_customer_name text,
  p_customer_email text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb,
  p_promo_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guest_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_order_id uuid;
begin
  v_order_id := private.create_order_internal(
    p_brand_slug,
    null,
    p_customer_name,
    p_customer_email,
    p_phone,
    p_city,
    p_address,
    p_notes,
    p_payment_method,
    p_items,
    v_guest_token,
    p_promo_code
  );

  return jsonb_build_object('orderId', v_order_id, 'guestToken', v_guest_token);
end;
$$;

create or replace function public.place_guest_order(
  p_brand_slug text,
  p_customer_name text,
  p_customer_email text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_items jsonb,
  p_promo_code text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return private.place_guest_order(
    p_brand_slug,
    p_customer_name,
    p_customer_email,
    p_phone,
    p_city,
    p_address,
    p_notes,
    p_payment_method,
    p_items,
    p_promo_code
  );
end;
$$;

create or replace function private.get_guest_order(
  p_order_id uuid,
  p_guest_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
begin
  if p_order_id is null or char_length(coalesce(p_guest_token, '')) < 32 then
    return null;
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id
    and user_id is null
    and guest_token is not null
    and guest_token = p_guest_token;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', items.id,
        'productName', items.product_name,
        'quantity', items.quantity,
        'unitPriceCents', items.unit_price_cents
      )
      order by items.id
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items as items
  where items.order_id = v_order.id;

  return jsonb_build_object(
    'id', v_order.id,
    'status', v_order.status,
    'paymentMethod', v_order.payment_method,
    'customerName', v_order.customer_name,
    'email', coalesce(v_order.customer_email, ''),
    'phone', v_order.phone,
    'city', v_order.city,
    'address', v_order.address,
    'notes', v_order.notes,
    'subtotalCents', v_order.subtotal_cents,
    'discountCents', v_order.discount_cents,
    'promoCode', v_order.promo_code,
    'promoDiscountPercent', v_order.promo_discount_percent,
    'totalCents', v_order.total_cents,
    'createdAt', v_order.created_at,
    'isGuest', true,
    'items', v_items
  );
end;
$$;

revoke all on function private.create_order_internal(text, uuid, text, text, text, text, text, text, text, jsonb, text, text) from public, anon, authenticated;
revoke all on function private.place_order(text, text, text, text, text, text, jsonb, text) from public, anon;
revoke all on function public.place_order(text, text, text, text, text, text, jsonb, text) from public, anon;
revoke all on function private.place_guest_order(text, text, text, text, text, text, text, text, jsonb, text) from public;
revoke all on function public.place_guest_order(text, text, text, text, text, text, text, text, jsonb, text) from public;

grant execute on function private.place_order(text, text, text, text, text, text, jsonb, text) to authenticated;
grant execute on function public.place_order(text, text, text, text, text, text, jsonb, text) to authenticated;
grant execute on function private.place_guest_order(text, text, text, text, text, text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.place_guest_order(text, text, text, text, text, text, text, text, jsonb, text) to anon, authenticated;
