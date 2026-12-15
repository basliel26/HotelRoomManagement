-- 0002_rls.sql
-- Row Level Security: admin = all branches, receptionist = own branch.

alter table public.branches enable row level security;
alter table public.profiles enable row level security;
alter table public.room_types enable row level security;
alter table public.rooms enable row level security;
alter table public.rentals enable row level security;
alter table public.breakfast_types enable row level security;
alter table public.meal_services enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

create or replace function public.my_branch_id()
returns uuid language sql stable security definer set search_path = public as $$
  select p.branch_id from public.profiles p where p.id = auth.uid();
$$;

-- profiles: user reads self; admin reads all; admin manages; user can update own basic fields via app logic
create policy profiles_select_self on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_admin_insert on public.profiles for insert with check (public.is_admin());
create policy profiles_admin_update on public.profiles for update using (public.is_admin());
create policy profiles_admin_delete on public.profiles for delete using (public.is_admin());

-- branches
create policy branches_select on public.branches for select
  using (public.is_admin() or id = public.my_branch_id());
create policy branches_admin_write on public.branches for all
  using (public.is_admin()) with check (public.is_admin());

-- room_types / rooms / breakfast_types / rentals / meal_services (branch-scoped)
create policy room_types_select on public.room_types for select
  using (public.is_admin() or branch_id = public.my_branch_id());
create policy room_types_admin_write on public.room_types for all
  using (public.is_admin()) with check (public.is_admin());

create policy rooms_select on public.rooms for select
  using (public.is_admin() or branch_id = public.my_branch_id());
create policy rooms_admin_write on public.rooms for all
  using (public.is_admin()) with check (public.is_admin());

create policy breakfast_types_select on public.breakfast_types for select
  using (public.is_admin() or branch_id = public.my_branch_id());
create policy breakfast_types_admin_write on public.breakfast_types for all
  using (public.is_admin()) with check (public.is_admin());

create policy rentals_select on public.rentals for select
  using (public.is_admin() or branch_id = public.my_branch_id());
create policy rentals_insert on public.rentals for insert
  with check (public.is_admin() or branch_id = public.my_branch_id());
create policy rentals_update on public.rentals for update
  using (public.is_admin() or branch_id = public.my_branch_id())
  with check (public.is_admin() or branch_id = public.my_branch_id());
create policy rentals_delete on public.rentals for delete
  using (public.is_admin());

create policy meal_services_select on public.meal_services for select
  using (public.is_admin() or branch_id = public.my_branch_id());
create policy meal_services_insert on public.meal_services for insert
  with check (public.is_admin() or branch_id = public.my_branch_id());
create policy meal_services_update on public.meal_services for update
  using (public.is_admin() or branch_id = public.my_branch_id())
  with check (public.is_admin() or branch_id = public.my_branch_id());
create policy meal_services_delete on public.meal_services for delete
  using (public.is_admin());
