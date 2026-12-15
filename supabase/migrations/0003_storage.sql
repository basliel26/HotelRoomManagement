-- 0003_storage.sql
-- ID scan storage bucket (create bucket in Supabase dashboard or via API: "id-scans", private)
-- Policies assume authenticated users; receptionist access is constrained by app + signed URLs.

insert into storage.buckets (id, name, public)
values ('id-scans', 'id-scans', false)
on conflict (id) do nothing;

create policy "id_scans_auth_read" on storage.objects
for select to authenticated
using (bucket_id = 'id-scans');

create policy "id_scans_auth_insert" on storage.objects
for insert to authenticated
with check (bucket_id = 'id-scans');

create policy "id_scans_auth_update" on storage.objects
for update to authenticated
using (bucket_id = 'id-scans');
