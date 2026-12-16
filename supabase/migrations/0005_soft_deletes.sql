-- 0005_soft_deletes.sql
-- Align remote schema with local offline-first soft-delete + sync.

alter table public.branches add column if not exists deleted_at timestamptz;
alter table public.profiles add column if not exists deleted_at timestamptz;
alter table public.room_types add column if not exists deleted_at timestamptz;
alter table public.rooms add column if not exists deleted_at timestamptz;
alter table public.rentals add column if not exists deleted_at timestamptz;
alter table public.breakfast_types add column if not exists deleted_at timestamptz;
alter table public.meal_services add column if not exists deleted_at timestamptz;

create index if not exists branches_updated_at_idx on public.branches (updated_at);
create index if not exists profiles_updated_at_idx on public.profiles (updated_at);
create index if not exists room_types_updated_at_idx on public.room_types (updated_at);
create index if not exists breakfast_types_updated_at_idx on public.breakfast_types (updated_at);
