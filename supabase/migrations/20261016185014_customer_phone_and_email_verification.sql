alter table public.profiles
  add column phone text,
  add column email_verified_at timestamptz;

alter table public.profiles
  add constraint profiles_phone_format check (
    phone is null or phone ~ '^\+[1-9]\d{7,14}$'
  );

update public.profiles
set email_verified_at = now()
where email_verified_at is null;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen_name text;
  chosen_phone text;
begin
  chosen_name := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, 'customer'), '@', 1),
      'Customer'
    ),
    80
  );
  chosen_phone := nullif(regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '\s', '', 'g'), '');
  if chosen_phone is not null and chosen_phone !~ '^\+[1-9]\d{7,14}$' then
    chosen_phone := null;
  end if;

  insert into public.profiles (id, full_name, email, role, phone, email_verified_at)
  values (new.id, chosen_name, coalesce(new.email, ''), 'customer', chosen_phone, null);

  return new;
end;
$$;

create or replace function private.mark_email_verified()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first.';
  end if;

  update public.profiles
  set email_verified_at = coalesce(email_verified_at, now())
  where id = (select auth.uid());
end;
$$;

create or replace function public.mark_email_verified()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform private.mark_email_verified();
end;
$$;

revoke all on function private.mark_email_verified() from public;
revoke all on function public.mark_email_verified() from public;
grant execute on function private.mark_email_verified() to authenticated;
grant execute on function public.mark_email_verified() to authenticated;
