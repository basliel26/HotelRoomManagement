-- 0001_init.sql
-- Core schema for Hotel Room Management (Supabase/Postgres)

create extension if not exists pgcrypto;

create type public.user_role as enum ('admin', 'receptionist');
create type public.rental_status as enum ('active', 'completed', 'cancelled');
create type public.payment_method as enum ('cash', 'transfer');
create type public.delivery_method as enum ('restaurant', 'room');

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  role public.user_role not null,
  branch_id uuid references public.branches(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint receptionist_requires_branch check (role <> 'receptionist' or branch_id is not null)
);

create table public.room_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  base_price numeric(12,2) not null check (base_price >= 0),
  branch_id uuid not null references public.branches(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, name)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_number text not null,
  room_type_id uuid not null references public.room_types(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete cascade,
  floor text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, room_number)
);

create table public.rentals (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete restrict,
  receptionist_id uuid not null references public.profiles(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  customer_name text not null,
  customer_phone text not null default '',
  customer_id_number text not null default '',
  customer_id_scan_front text not null default '',
  customer_id_scan_back text not null default '',
  check_in timestamptz not null,
  expected_check_out timestamptz not null,
  actual_check_out timestamptz,
  daily_rate numeric(12,2) not null check (daily_rate >= 0),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  payment_method public.payment_method not null default 'cash',
  status public.rental_status not null default 'active',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint checkout_after_checkin check (expected_check_out >= check_in)
);

-- Prevent double-booking: only one active rental per room.
create unique index rentals_one_active_per_room_idx
  on public.rentals (room_id)
  where status = 'active';

create table public.breakfast_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(12,2) not null check (price >= 0),
  branch_id uuid not null references public.branches(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, name)
);

create table public.meal_services (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  meal_type text not null default 'breakfast',
  breakfast_type_id uuid references public.breakfast_types(id) on delete set null,
  item_name text not null default '',
  item_price numeric(12,2) not null default 0,
  service_date date not null,
  delivery_method public.delivery_method not null default 'restaurant',
  served_by uuid references public.profiles(id) on delete set null,
  served_at timestamptz not null default now(),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rental_id, meal_type, service_date)
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.branches for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.room_types for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.rooms for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.rentals for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.breakfast_types for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.meal_services for each row execute function public.set_updated_at();

create index rentals_branch_status_idx on public.rentals (branch_id, status);
create index rentals_updated_at_idx on public.rentals (updated_at);
create index rooms_branch_idx on public.rooms (branch_id);
create index meal_services_rental_date_idx on public.meal_services (rental_id, service_date);
