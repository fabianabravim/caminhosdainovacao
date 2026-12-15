BEGIN;

-- Prepare the exact, already-claimed test identity for the Connector role.
-- Abort rather than activating, relinking, or assigning a Nucleus to any row.
DO $$
DECLARE
  v_user uuid;
  v_auth_count integer;
  v_authorization_count integer;
BEGIN
  SELECT count(*) INTO v_auth_count
  FROM auth.users
  WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com'
    AND email_confirmed_at IS NOT NULL;
  IF v_auth_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one confirmed CONECTOR TESTE identity; found %.', v_auth_count;
  END IF;
  SELECT id INTO v_user
  FROM auth.users
  WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com'
    AND email_confirmed_at IS NOT NULL;

  SELECT count(*) INTO v_authorization_count
  FROM public.conectores_autorizados
  WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com';
  IF v_authorization_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one authorization row for CONECTOR TESTE; found %.', v_authorization_count;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.conectores_autorizados
    WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com'
      AND ativo AND claimed_by = v_user AND nucleo_id IS NULL
      AND role IN ('CONECTOR', 'COORDENACAO')
  ) THEN
    RAISE EXCEPTION 'CONECTOR TESTE must already be active, self-claimed, unassigned, and not an Administrator.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.perfis
    WHERE user_id = v_user AND ativo AND nucleo_id IS NULL
  ) THEN
    RAISE EXCEPTION 'CONECTOR TESTE profile must already be active and unassigned to a Nucleus.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = v_user AND role = 'ADMINISTRADOR'
  ) THEN
    RAISE EXCEPTION 'Unexpected Administrator role on CONECTOR TESTE; refusing automatic role removal.';
  END IF;

  UPDATE public.conectores_autorizados
  SET role = 'CONECTOR', global_test_scope = true
  WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com'
    AND ativo AND claimed_by = v_user AND nucleo_id IS NULL;

  DELETE FROM public.user_roles
  WHERE user_id = v_user AND role <> 'CONECTOR';
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user, 'CONECTOR')
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

-- A session setting must never let the global test identity impersonate a
-- territorial scope. Existing Connector and Coordinator scopes still resolve
-- exclusively from the active profile.
CREATE OR REPLACE FUNCTION private.current_nucleo_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.nucleo_id
  FROM public.perfis p
  WHERE p.user_id = auth.uid() AND p.ativo = true
$$;

-- Keep the existing validated/idempotent environment save pipeline. The
-- test-only branch accepts a NULL nucleus and never sets a session nucleus.
DO $$
DECLARE
  v_definition text;
  v_updated text;
BEGIN
  v_definition := pg_get_functiondef(
    'private.salvar_mapeamento_catalogo_v1(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,boolean)'::regprocedure
  );
  v_updated := replace(
    v_definition,
    'IF v_nucleo_id IS NULL THEN',
    'IF v_nucleo_id IS NULL AND NOT private.is_global_test_connector(v_user_id) THEN'
  );
  IF v_updated = v_definition THEN
    RAISE EXCEPTION 'Unexpected environment catalog function body; refusing to change its nucleus guard.';
  END IF;
  EXECUTE v_updated;

  v_definition := pg_get_functiondef(
    'public.salvar_mapeamento_ambiente(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid)'::regprocedure
  );
  v_updated := replace(
    v_definition,
    'OR private.current_nucleo_id() IS NULL THEN',
    'OR (private.current_nucleo_id() IS NULL AND NOT private.is_global_test_connector(v_autor)) THEN'
  );
  IF v_updated = v_definition THEN
    RAISE EXCEPTION 'Unexpected environment wrapper function body; refusing to change its nucleus guard.';
  END IF;
  EXECUTE v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.salvar_mapeamento_ambiente_teste_sem_nucleo(
  p_id uuid,
  p_nome text,
  p_municipio text,
  p_tipo public.tipo_ambiente_mapeado,
  p_respostas jsonb,
  p_forma public.forma_realizacao_atividade,
  p_participante uuid,
  p_enviar boolean,
  p_evidencias uuid[],
  p_chave_cadastro uuid,
  p_chave_operacao uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_global_test_connector(auth.uid())
    OR NOT EXISTS (
      SELECT 1 FROM public.perfis
      WHERE user_id = auth.uid() AND ativo AND nucleo_id IS NULL
    ) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Perfil de teste sem autorização para o cadastro sem Núcleo.';
  END IF;
  IF p_forma IS DISTINCT FROM 'individual' OR p_participante IS NOT NULL THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'O perfil de teste pode cadastrar ambientes somente individualmente.';
  END IF;

  -- Reuse all current server-side validation, write protection, idempotency,
  -- and evidence handling. Its test trigger forces nucleo_id NULL/is_test.
  v_id := public.salvar_mapeamento_ambiente(
    p_id, p_nome, p_municipio, p_tipo, p_respostas, p_forma, p_participante,
    p_enviar, p_evidencias, p_chave_cadastro, p_chave_operacao
  );
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente_teste_sem_nucleo(
  uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente_teste_sem_nucleo(
  uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid
) TO authenticated;

-- Retire o legacy RPC that required and accepted a real Nucleus for this test identity.
DROP FUNCTION IF EXISTS public.salvar_mapeamento_ambiente_teste_global(
  uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid,text
);

COMMIT;
