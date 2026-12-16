create table if not exists public.rental_payments (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  receptionist_id uuid references public.profiles(id) on delete set null,
  payment_type text not null default 'other' check (payment_type in ('check_in','extension','top_up')),
  amount numeric(12,2) not null check (amount >= 0),
  payment_method public.payment_method not null default 'cash',
  paid_at timestamptz not null default now(),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists rental_payments_branch_idx on public.rental_payments(branch_id);
create index if not exists rental_payments_rental_idx on public.rental_payments(rental_id);
create index if not exists rental_payments_paid_at_idx on public.rental_payments(paid_at);
create index if not exists rental_payments_updated_at_idx on public.rental_payments(updated_at);

drop trigger if exists rental_payments_set_updated_at on public.rental_payments;
create trigger rental_payments_set_updated_at before update on public.rental_payments
for each row execute function public.set_updated_at();

alter table public.rental_payments enable row level security;

drop policy if exists rental_payments_select on public.rental_payments;
create policy rental_payments_select on public.rental_payments for select
  using (public.is_admin() or branch_id = public.my_branch_id());

drop policy if exists rental_payments_insert on public.rental_payments;
create policy rental_payments_insert on public.rental_payments for insert
  with check (public.is_admin() or branch_id = public.my_branch_id());

drop policy if exists rental_payments_update on public.rental_payments;
create policy rental_payments_update on public.rental_payments for update
  using (public.is_admin() or branch_id = public.my_branch_id())
  with check (public.is_admin() or branch_id = public.my_branch_id());

drop policy if exists rental_payments_delete on public.rental_payments;
create policy rental_payments_delete on public.rental_payments for delete
  using (public.is_admin());

grant select, insert, update, delete on public.rental_payments to authenticated;
grant all on public.rental_payments to service_role;
