-- Optional demo seed (run after 0001_init.sql). Safe to edit.
-- Creates 1 branch + room types + rooms. Users/profiles are created via Supabase Auth + profile insert (see SETUP.md).

insert into public.branches (id, name, location, phone)
values ('11111111-1111-1111-1111-111111111111', 'Main Branch', 'Woliso', '')
on conflict (id) do nothing;

insert into public.room_types (id, name, base_price, branch_id) values
  ('22222222-1111-1111-1111-111111111111', 'Standard', 800.00, '11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222', 'Deluxe',   1200.00, '11111111-1111-1111-1111-111111111111')
on conflict (branch_id, name) do nothing;

insert into public.rooms (id, room_number, room_type_id, branch_id, floor) values
  ('33333333-0001-0001-0001-000000000001', '101', '22222222-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', '1'),
  ('33333333-0002-0002-0002-000000000002', '102', '22222222-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', '1'),
  ('33333333-0003-0003-0003-000000000003', '201', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', '2')
on conflict (branch_id, room_number) do nothing;

insert into public.breakfast_types (id, name, price, branch_id, is_active) values
  ('44444444-1111-1111-1111-111111111111', 'Normal Breakfast', 150.00, '11111111-1111-1111-1111-111111111111', true),
  ('44444444-2222-2222-2222-222222222222', 'Special Breakfast', 250.00, '11111111-1111-1111-1111-111111111111', true)
on conflict (branch_id, name) do nothing;