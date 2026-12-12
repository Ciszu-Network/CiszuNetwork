-- 93 — Permisos del service_role sobre los tickets de auth.
-- La tabla existe y las políticas RLS siguen denegando al resto de roles;
-- el service_role necesita GRANT explícito para insertar/leer los tickets.
grant usage on schema internal to service_role;
grant select, insert, update, delete on internal.auth_tickets to service_role;
