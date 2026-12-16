-- Saved delivery addresses for authenticated customers.
-- Uses strict per-user RLS with explicit authenticated grants and a SECURITY INVOKER upsert RPC.

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default '',
  phone text not null,
  city text not null,
  address text not null,
  notes text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_addresses_label_length check (char_length(btrim(label)) <= 40),
  constraint customer_addresses_phone_length check (char_length(btrim(phone)) between 6 and 40),
  constraint customer_addresses_city_length check (char_length(btrim(city)) between 2 and 80),
  constraint customer_addresses_address_length check (char_length(btrim(address)) between 4 and 240),
  constraint customer_addresses_notes_length check (notes is null or char_length(notes) <= 500)
);

create index if not exists customer_addresses_user_id_idx
  on public.customer_addresses (user_id, is_default desc, updated_at desc);

create unique index if not exists customer_addresses_one_default_idx
  on public.customer_addresses (user_id)
  where is_default;

alter table public.customer_addresses enable row level security;

revoke all on public.customer_addresses from public, anon, authenticated;
grant select, insert, update, delete on public.customer_addresses to authenticated;

drop policy if exists customer_addresses_select_own on public.customer_addresses;
create policy customer_addresses_select_own
  on public.customer_addresses
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists customer_addresses_insert_own on public.customer_addresses;
create policy customer_addresses_insert_own
  on public.customer_addresses
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists customer_addresses_update_own on public.customer_addresses;
create policy customer_addresses_update_own
  on public.customer_addresses
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists customer_addresses_delete_own on public.customer_addresses;
create policy customer_addresses_delete_own
  on public.customer_addresses
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Backfill unique addresses from previous signed-in orders so returning customers
-- immediately see their last delivery address.
with deduped as (
  select distinct on (o.user_id, lower(btrim(o.city)), lower(btrim(o.address)))
    o.user_id,
    btrim(o.phone) as phone,
    btrim(o.city) as city,
    btrim(o.address) as address,
    nullif(btrim(coalesce(o.notes, '')), '') as notes,
    o.created_at
  from public.orders as o
  where o.user_id is not null
    and char_length(btrim(o.phone)) between 6 and 40
    and char_length(btrim(o.city)) between 2 and 80
    and char_length(btrim(o.address)) between 4 and 240
  order by o.user_id, lower(btrim(o.city)), lower(btrim(o.address)), o.created_at desc
),
ranked as (
  select
    d.*,
    row_number() over (partition by d.user_id order by d.created_at desc) as rn
  from deduped as d
)
insert into public.customer_addresses (user_id, label, phone, city, address, notes, is_default, created_at, updated_at)
select
  r.user_id,
  '',
  r.phone,
  r.city,
  r.address,
  r.notes,
  r.rn = 1,
  r.created_at,
  r.created_at
from ranked as r
where not exists (
  select 1
  from public.customer_addresses as existing
  where existing.user_id = r.user_id
);

-- Atomic upsert for a signed-in customer's saved address (runs under caller's RLS).
create or replace function public.save_customer_address(
  p_phone text,
  p_city text,
  p_address text,
  p_label text default '',
  p_notes text default '',
  p_is_default boolean default true
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_label text := btrim(coalesce(p_label, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_address text := btrim(coalesce(p_address, ''));
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  v_existing_id uuid;
  v_make_default boolean := coalesce(p_is_default, true);
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Sign in first';
  end if;

  if char_length(v_label) > 40 then
    raise exception 'Address label is too long';
  end if;

  if char_length(v_phone) < 6 or char_length(v_phone) > 40
    or char_length(v_city) < 2 or char_length(v_city) > 80
    or char_length(v_address) < 4 or char_length(v_address) > 240
    or char_length(coalesce(v_notes, '')) > 500 then
    raise exception 'Check the phone, city, and address';
  end if;

  if not exists (
    select 1 from public.customer_addresses where user_id = v_uid
  ) then
    v_make_default := true;
  end if;

  select id
  into v_existing_id
  from public.customer_addresses
  where user_id = v_uid
    and lower(btrim(city)) = lower(v_city)
    and lower(btrim(address)) = lower(v_address)
  order by updated_at desc
  limit 1;

  if v_make_default then
    update public.customer_addresses
    set is_default = false
    where user_id = v_uid
      and is_default
      and (v_existing_id is null or id <> v_existing_id);
  end if;

  if v_existing_id is not null then
    update public.customer_addresses
    set
      label = case when v_label <> '' then v_label else label end,
      phone = v_phone,
      city = v_city,
      address = v_address,
      notes = v_notes,
      is_default = case when v_make_default then true else is_default end,
      updated_at = now()
    where id = v_existing_id
      and user_id = v_uid
    returning id into v_id;
  else
    insert into public.customer_addresses (
      user_id, label, phone, city, address, notes, is_default
    )
    values (
      v_uid, v_label, v_phone, v_city, v_address, v_notes, v_make_default
    )
    returning id into v_id;
  end if;

  return v_id;
end;
$$;

revoke all on function public.save_customer_address(text, text, text, text, text, boolean) from public, anon;
grant execute on function public.save_customer_address(text, text, text, text, text, boolean) to authenticated;
