drop policy if exists meal_services_delete on public.meal_services;
create policy meal_services_delete on public.meal_services for delete
  using (public.is_admin() or branch_id = public.my_branch_id());
