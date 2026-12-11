BEGIN;

-- Mantém o RPC existente como caminho único de criação e edição.
DROP FUNCTION IF EXISTS public.admin_salvar_usuario_autorizado(
  uuid, uuid, text, public.app_role, text, boolean
);

CREATE OR REPLACE FUNCTION public.admin_salvar_usuario_autorizado(
  p_admin_id uuid,
  p_autorizacao_id uuid,
  p_nome text,
  p_email text,
  p_role public.app_role,
  p_nucleo_id text,
  p_global_test_scope boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_claimed_by uuid;
  v_ativo boolean;
  v_email text;
  v_linhas integer;
BEGIN
  IF NOT private.has_role(p_admin_id, 'ADMINISTRADOR'::public.app_role)
     OR NOT EXISTS (
       SELECT 1 FROM public.perfis
       WHERE user_id = p_admin_id AND ativo = true
     ) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Acesso restrito a Administradores ativos.';
  END IF;

  IF p_global_test_scope AND (p_role <> 'CONECTOR'::public.app_role OR p_nucleo_id IS NOT NULL) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'A abrangência global exige papel CONECTOR e Núcleo fixo vazio.';
  END IF;
  IF p_role = 'CONECTOR'::public.app_role AND p_nucleo_id IS NULL AND NOT p_global_test_scope THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Conectores comuns precisam de Núcleo Territorial.';
  END IF;
  IF p_nucleo_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.nucleos_territoriais WHERE id = p_nucleo_id
  ) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Núcleo Territorial inválido.';
  END IF;
  IF nullif(btrim(p_email), '') IS NULL THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Informe um e-mail válido para a autorização.';
  END IF;

  IF p_autorizacao_id IS NULL THEN
    INSERT INTO public.conectores_autorizados (
      nome, email, role, nucleo_id, ativo, demonstrativo, global_test_scope
    ) VALUES (
      p_nome, lower(btrim(p_email)), p_role, p_nucleo_id, true, false, p_global_test_scope
    );
    RETURN;
  END IF;

  SELECT claimed_by, ativo, email
    INTO v_claimed_by, v_ativo, v_email
    FROM public.conectores_autorizados
    WHERE id = p_autorizacao_id
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE SQLSTATE 'PT404' USING MESSAGE = 'Autorização de usuário não encontrada.';
  END IF;

  IF v_claimed_by = p_admin_id AND p_role <> 'ADMINISTRADOR'::public.app_role THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Um Administrador não pode alterar o próprio papel.';
  END IF;
  IF v_claimed_by IS NOT NULL AND lower(btrim(p_email)) <> lower(btrim(v_email)) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'O e-mail de um acesso já criado não pode ser alterado.';
  END IF;
  IF p_global_test_scope AND (NOT v_ativo OR (
    v_claimed_by IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.perfis WHERE user_id = v_claimed_by AND ativo = true
    )
  )) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'A abrangência global exige um Conector ativo.';
  END IF;

  UPDATE public.conectores_autorizados
     SET nome = p_nome,
         email = CASE WHEN claimed_by IS NULL THEN lower(btrim(p_email)) ELSE email END,
         role = p_role,
         nucleo_id = p_nucleo_id,
         global_test_scope = p_global_test_scope
   WHERE id = p_autorizacao_id;

  IF v_claimed_by IS NOT NULL THEN
    UPDATE public.perfis SET nome = p_nome, nucleo_id = p_nucleo_id
     WHERE user_id = v_claimed_by;
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    IF v_linhas <> 1 THEN
      RAISE SQLSTATE 'PT404' USING MESSAGE = 'O perfil associado não foi encontrado; nenhuma alteração foi salva.';
    END IF;

    DELETE FROM public.user_roles WHERE user_id = v_claimed_by;
    INSERT INTO public.user_roles (user_id, role) VALUES (v_claimed_by, p_role);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_salvar_usuario_autorizado(
  uuid, uuid, text, text, public.app_role, text, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_salvar_usuario_autorizado(
  uuid, uuid, text, text, public.app_role, text, boolean
) TO service_role;

COMMIT;
