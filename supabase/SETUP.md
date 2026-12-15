# Supabase Setup

## 1) Create project
- Supabase dashboard -> New project
- Save the database password

## 2) Apply migrations (SQL Editor, in order)
Run these files in order:
1. supabase/migrations/0001_init.sql
2. supabase/migrations/0002_rls.sql
3. supabase/migrations/0003_storage.sql

## 3) Create Auth user (dashboard)
- Authentication -> Users -> Add user
- Create the owner/admin user (email + password)

## 4) Create admin profile
Run in SQL Editor (replace values):

`sql
insert into public.profiles (id, username, full_name, role, branch_id)
select id, 'admin', 'Hotel Owner', 'admin', null
from auth.users
where email = 'OWNER_EMAIL_HERE'
on conflict (id) do update set role='admin', full_name=excluded.full_name;
`

## 5) Configure desktop app
Edit pps/desktop/.env:

`env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
`

Get both from Supabase: Project Settings -> API.

## 6) First data
- Log in as admin in the app
- Create branches, room types, rooms, receptionist accounts

## Notes
- App uses anon key + user auth only (never service-role key).
- RLS enforces: admin = all branches, receptionist = own branch.
- Storage bucket id-scans is private; used for ID images.