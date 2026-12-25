-- Allow guest checkout orders without an email address.
-- Email remains validated whenever provided.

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

  if p_user_id is null and p_guest_token is null then
    raise exception 'Guest session missing';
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

revoke all on function private.create_order_internal(text, uuid, text, text, text, text, text, text, text, jsonb, text, text) from public, anon, authenticated;
