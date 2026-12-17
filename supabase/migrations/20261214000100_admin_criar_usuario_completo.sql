BEGIN;

-- Complete only brand-new identities. Auth creation remains in the trusted
-- server function; this RPC atomically writes the related public records.
CREATE OR REPLACE FUNCTION public.admin_criar_usuario_completo(
  p_admin_id uuid,
  p_auth_user_id uuid,
  p_nome text,
  p_email text,
  p_role public.app_role,
  p_nucleo_id text,
  p_global_test_scope boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text := lower(btrim(p_email));
  v_autorizacao_id uuid;
BEGIN
  IF NOT private.has_role(p_admin_id, 'ADMINISTRADOR'::public.app_role)
     OR NOT EXISTS (
       SELECT 1 FROM public.perfis
       WHERE user_id = p_admin_id AND ativo = true
     ) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Acesso restrito a Administradores ativos.';
  END IF;

  IF p_auth_user_id IS NULL
     OR p_role IS NULL
     OR p_global_test_scope IS NULL
     OR nullif(btrim(p_nome), '') IS NULL
     OR nullif(v_email, '') IS NULL THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Identidade, nome e e-mail são obrigatórios.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = p_auth_user_id
      AND lower(email) = v_email
      AND email_confirmed_at IS NOT NULL
  ) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'A identidade Auth confirmada não corresponde ao e-mail informado.';
  END IF;

  IF p_global_test_scope
     AND (p_role <> 'CONECTOR'::public.app_role OR p_nucleo_id IS NOT NULL
       OR v_email <> 'conector.caminhosdainovacao@gmail.com') THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'A abrangência global é exclusiva da conta Conector Teste sem Núcleo.';
  END IF;
  IF v_email = 'conector.caminhosdainovacao@gmail.com'
     AND (p_role <> 'CONECTOR'::public.app_role OR p_nucleo_id IS NOT NULL OR NOT p_global_test_scope) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'A conta Conector Teste exige papel CONECTOR, abrangência global e ausência de Núcleo.';
  END IF;
  IF p_role = 'CONECTOR'::public.app_role AND p_nucleo_id IS NULL AND NOT p_global_test_scope THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Conectores comuns precisam de Núcleo Territorial.';
  END IF;
  IF p_nucleo_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.nucleos_territoriais WHERE id = p_nucleo_id
  ) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Núcleo Territorial inválido.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.conectores_autorizados WHERE lower(email) = v_email)
     OR EXISTS (SELECT 1 FROM public.perfis WHERE lower(email) = v_email)
     OR EXISTS (SELECT 1 FROM public.perfis WHERE user_id = p_auth_user_id)
     OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_auth_user_id) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'Já existe uma autorização ou perfil para esta identidade.';
  END IF;

  INSERT INTO public.conectores_autorizados (
    nome, email, role, nucleo_id, ativo, demonstrativo,
    global_test_scope, claimed_by, claimed_at
  ) VALUES (
    btrim(p_nome), v_email, p_role, p_nucleo_id, true, false,
    p_global_test_scope, p_auth_user_id, now()
  ) RETURNING id INTO v_autorizacao_id;

  INSERT INTO public.perfis (user_id, nome, email, nucleo_id, ativo, demonstrativo)
  VALUES (p_auth_user_id, btrim(p_nome), v_email, p_nucleo_id, true, false);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (p_auth_user_id, p_role);

  RETURN v_autorizacao_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_criar_usuario_completo(
  uuid, uuid, text, text, public.app_role, text, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_criar_usuario_completo(
  uuid, uuid, text, text, public.app_role, text, boolean
) TO service_role;

COMMIT;
