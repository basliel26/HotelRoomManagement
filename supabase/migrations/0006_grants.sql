-- 0006_grants.sql
-- Table privileges (GRANTs) are separate from RLS. RLS controls which rows;
-- GRANTs control whether the role can access the table at all.
grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

grant usage, select, update on all sequences in schema public to authenticated, service_role;

-- defaults for future objects created in this schema
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select, update on sequences to authenticated, service_role;
