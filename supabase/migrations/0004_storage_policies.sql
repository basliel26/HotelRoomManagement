-- 0004_storage_policies.sql
-- Branch-scoped private ID scan storage policies.

drop policy if exists "id_scans_auth_read" on storage.objects;
drop policy if exists "id_scans_auth_insert" on storage.objects;
drop policy if exists "id_scans_auth_update" on storage.objects;

create policy "id_scans_select_own_branch" on storage.objects
for select to authenticated
using (
  bucket_id = 'id-scans'
  and (
    public.is_admin()
    or (storage.foldername(name))[1] = public.my_branch_id()::text
  )
);

create policy "id_scans_insert_own_branch" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'id-scans'
  and (
    public.is_admin()
    or (storage.foldername(name))[1] = public.my_branch_id()::text
  )
);

create policy "id_scans_update_own_branch" on storage.objects
for update to authenticated
using (
  bucket_id = 'id-scans'
  and (
    public.is_admin()
    or (storage.foldername(name))[1] = public.my_branch_id()::text
  )
);

create policy "id_scans_delete_own_branch" on storage.objects
for delete to authenticated
using (
  bucket_id = 'id-scans'
  and (
    public.is_admin()
    or (storage.foldername(name))[1] = public.my_branch_id()::text
  )
);
