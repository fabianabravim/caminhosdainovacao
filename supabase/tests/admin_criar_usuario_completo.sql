-- Static security contract for the admin account-creation RPC.
-- This test intentionally does not create Auth users or write application data.
BEGIN;
DO $$
DECLARE
  v_func regprocedure := 'public.admin_criar_usuario_completo(uuid,uuid,text,text,public.app_role,text,boolean)'::regprocedure;
  v_def text;
BEGIN
  SELECT pg_get_functiondef(v_func) INTO v_def;
  IF v_def NOT ILIKE '%private.has_role(p_admin_id, ''ADMINISTRADOR''%'
     OR v_def NOT ILIKE '%user_id = p_admin_id AND ativo = true%' THEN
    RAISE EXCEPTION 'The RPC must require an active Administrator.';
  END IF;
  IF v_def NOT ILIKE '%auth.users%'
     OR v_def NOT ILIKE '%email_confirmed_at IS NOT NULL%'
     OR v_def NOT ILIKE '%id = p_auth_user_id%' THEN
    RAISE EXCEPTION 'The RPC must verify the newly created, confirmed Auth identity.';
  END IF;
  IF v_def NOT ILIKE '%INSERT INTO public.conectores_autorizados%'
     OR v_def NOT ILIKE '%INSERT INTO public.perfis%'
     OR v_def NOT ILIKE '%INSERT INTO public.user_roles%' THEN
    RAISE EXCEPTION 'The RPC must atomically create authorization, profile, and role.';
  END IF;
  IF v_def NOT ILIKE '%Conectores comuns precisam de Núcleo Territorial%'
     OR v_def NOT ILIKE '%conector.caminhosdainovacao@gmail.com%'
     OR v_def NOT ILIKE '%A abrangência global é exclusiva%' THEN
    RAISE EXCEPTION 'Connector nucleus and global test scope rules are missing.';
  END IF;
  IF has_function_privilege('anon', v_func, 'EXECUTE')
     OR has_function_privilege('authenticated', v_func, 'EXECUTE')
     OR NOT has_function_privilege('service_role', v_func, 'EXECUTE') THEN
    RAISE EXCEPTION 'Only the trusted server role may call the RPC.';
  END IF;
END;
$$;
ROLLBACK;
