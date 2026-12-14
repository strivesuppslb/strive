alter table public.catalog_terms
  add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog', 'catalog', true, 2097152, array['image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists catalog_objects_read on storage.objects;
drop policy if exists catalog_objects_insert on storage.objects;
drop policy if exists catalog_objects_update on storage.objects;
drop policy if exists catalog_objects_delete on storage.objects;

create policy catalog_objects_read on storage.objects
for select to anon, authenticated
using (bucket_id = 'catalog');

create policy catalog_objects_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'catalog'
  and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
  and (select private.is_admin_of(((storage.foldername(name))[1])::uuid))
);

create policy catalog_objects_update on storage.objects
for update to authenticated
using (
  bucket_id = 'catalog'
  and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
  and (select private.is_admin_of(((storage.foldername(name))[1])::uuid))
)
with check (
  bucket_id = 'catalog'
  and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
  and (select private.is_admin_of(((storage.foldername(name))[1])::uuid))
);

create policy catalog_objects_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'catalog'
  and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
  and (select private.is_admin_of(((storage.foldername(name))[1])::uuid))
);
