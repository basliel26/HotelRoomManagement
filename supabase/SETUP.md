# Supabase Setup

## 1) Create project
- Supabase dashboard -> New project
- Save the database password

## 2) Apply migrations (SQL Editor, in order)
Run these files in order:
1. `supabase/migrations/0001_init.sql`
2. `supabase/migrations/0002_rls.sql`
3. `supabase/migrations/0003_storage.sql`
4. `supabase/migrations/0004_storage_policies.sql`
5. `supabase/migrations/0005_soft_deletes.sql`
6. `supabase/migrations/0006_grants.sql`
7. `supabase/migrations/0007_payment_ledger.sql`
8. `supabase/migrations/0008_meal_service_delete.sql`
9. `supabase/migrations/0009_breakfast_pickup_tracking.sql`

The breakfast migration adds complimentary breakfast and waiter pickup tracking. Existing meal records are retained as already served.

## 3) Create the owner/admin user
- Supabase dashboard -> Authentication -> Users -> Add user
- Create the owner/admin user with email and password

## 4) Create admin profile
Run in SQL Editor (replace the email):

```sql
insert into public.profiles (id, username, full_name, role, branch_id)
select id, 'admin', 'Hotel Owner', 'admin', null
from auth.users
where email = 'OWNER_EMAIL_HERE'
on conflict (id) do update set role='admin', full_name=excluded.full_name;
```

## 5) Configure desktop app
Edit `apps/desktop/.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

Get both from Supabase: Project Settings -> API.

## 6) Deploy staff invite function
The Users page calls a secure Edge Function so the service-role key never reaches the desktop app.

With Supabase CLI linked to the project:

```powershell
# Get SERVICE_ROLE_KEY from Supabase Project Settings -> API -> service_role key.
supabase secrets set SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
supabase secrets set INVITE_REDIRECT_URL=https://YOUR_PROJECT.supabase.co/auth/v1/callback
supabase functions deploy create-user
supabase functions deploy delete-user
```

`SUPABASE_URL` and `SUPABASE_ANON_KEY` are provided automatically to Edge Functions by Supabase.

Without CLI:
- Supabase dashboard -> Edge Functions -> Create function -> name `create-user`
- Paste `supabase/functions/create-user/index.ts`
- Create another function named `delete-user` and paste `supabase/functions/delete-user/index.ts`
- Add secrets: `SUPABASE_SERVICE_ROLE_KEY`, optional `INVITE_REDIRECT_URL`

Both functions check the caller session and require `profiles.role = 'admin'`. Removing a staff account blocks sign-in and soft-deletes its profile so historical records remain intact. The last active administrator cannot be removed.

## 7) First data
- Log in as admin in the app
- Create branches, room types, rooms
- Invite receptionists from Users and assign their branch

## Notes
- App uses anon key + user auth only; service-role key stays in Supabase Edge Functions.
- RLS enforces: admin = all branches, receptionist = own branch.
- Storage bucket `id-scans` is private; used for ID images.
