-- Mantém o enum alinhado ao código e às migrations posteriores que autorizam
-- verificações administrativas. Deve vir após a criação inicial de app_role.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'ADMINISTRADOR';
