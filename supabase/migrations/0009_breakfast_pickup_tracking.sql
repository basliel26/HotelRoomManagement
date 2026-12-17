alter table public.meal_services
  add column if not exists room_id uuid,
  add column if not exists is_complimentary boolean not null default false,
  add column if not exists pickup_status text not null default 'picked_up',
  add column if not exists picked_up_by text not null default '',
  add column if not exists picked_up_at timestamptz;

update public.meal_services as meals
set room_id = rentals.room_id
from public.rentals
where meals.rental_id = rentals.id and meals.room_id is null;

alter table public.meal_services
  alter column room_id set not null;

alter table public.meal_services
  add constraint meal_services_room_id_fkey
  foreign key (room_id) references public.rooms(id) on delete restrict;

alter table public.meal_services
  alter column pickup_status set default 'pending';

alter table public.meal_services
  drop constraint if exists meal_services_rental_id_meal_type_service_date_key;

alter table public.meal_services
  add constraint meal_services_pickup_status_check
  check (pickup_status in ('pending', 'picked_up'));

create unique index if not exists meal_services_one_complimentary_per_day_idx
  on public.meal_services (room_id, service_date)
  where is_complimentary and deleted_at is null;
