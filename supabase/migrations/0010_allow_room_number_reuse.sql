alter table public.rooms
  drop constraint if exists rooms_branch_id_room_number_key;

create unique index if not exists idx_rooms_branch_room_active
  on public.rooms(branch_id, room_number)
  where deleted_at is null;
