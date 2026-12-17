BEGIN;

DO $$
DECLARE
  v_user uuid;
  v_role_count integer;
  v_test_column_count integer;
  v_policies_count integer;
  v_nullable_nuclei_count integer;
  v_auth_count integer;
  v_test_rpc text;
  v_scope_function text;
BEGIN
  SELECT count(*) INTO v_auth_count
  FROM auth.users WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com' AND email_confirmed_at IS NOT NULL;
  IF v_auth_count <> 1 THEN RAISE EXCEPTION 'Exactly one confirmed test identity is required.'; END IF;
  SELECT id INTO v_user FROM auth.users WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com' AND email_confirmed_at IS NOT NULL;
  IF NOT private.is_global_test_connector(v_user) THEN
    RAISE EXCEPTION 'Confirmed account is not classified as the global test connector.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.perfis WHERE user_id = v_user AND nucleo_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Test account must not have a territorial nucleus.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conectores_autorizados WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com'
    AND ativo AND global_test_scope AND role = 'CONECTOR' AND claimed_by = v_user AND nucleo_id IS NULL)
    OR NOT EXISTS (SELECT 1 FROM public.perfis WHERE user_id = v_user AND ativo AND nucleo_id IS NULL) THEN
    RAISE EXCEPTION 'Test authorization and profile must remain active, correctly claimed, and without a Nucleus.';
  END IF;
  SELECT count(*) INTO v_role_count FROM public.user_roles WHERE user_id = v_user;
  IF v_role_count <> 1 OR NOT private.has_role(v_user, 'CONECTOR')
    OR private.has_role(v_user, 'COORDENACAO') OR private.has_role(v_user, 'ADMINISTRADOR') THEN
    RAISE EXCEPTION 'Test identity must have only the operational connector role.';
  END IF;
  SELECT count(*) INTO v_test_column_count FROM information_schema.columns
  WHERE table_schema = 'public' AND column_name = 'is_test'
    AND table_name IN ('atividades_conectores','mapeamentos_ambientes','mapeamentos_suportes','entrevistas_ouvir','evidencias_fotograficas',
      'respostas_mapeamento_ambiente','revisoes_mapeamento_ambiente','respostas_mapeamento_suporte','revisoes_mapeamento_suporte',
      'respostas_entrevista_ouvir','avaliacoes_entrevista_ouvir');
  IF v_test_column_count <> 11 THEN RAISE EXCEPTION 'Persistent test markers are missing.'; END IF;
  SELECT count(*) INTO v_policies_count FROM pg_policies
  WHERE schemaname='public' AND permissive='RESTRICTIVE' AND (tablename,policyname) IN (
    ('atividades_conectores','test_scope_activities_select'),
    ('mapeamentos_ambientes','test_scope_environments_select'),
    ('mapeamentos_suportes','test_scope_support_select'),
    ('entrevistas_ouvir','test_scope_interviews_select'),
    ('evidencias_fotograficas','test_scope_evidence_select'),
    ('respostas_mapeamento_ambiente','test_scope_environment_answers_select'),
    ('revisoes_mapeamento_ambiente','test_scope_environment_reviews_select'),
    ('respostas_mapeamento_suporte','test_scope_support_answers_select'),
    ('revisoes_mapeamento_suporte','test_scope_support_reviews_select'),
    ('respostas_entrevista_ouvir','test_scope_interview_answers_select'),
    ('avaliacoes_entrevista_ouvir','test_scope_interview_reviews_select'),
    ('pontuacoes_missoes','test_scope_points_select')
  );
  IF v_policies_count <> 12 THEN RAISE EXCEPTION 'Restrictive isolation policies are missing.'; END IF;

  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename IN (
      'respostas_mapeamento_ambiente','revisoes_mapeamento_ambiente',
      'respostas_mapeamento_suporte','revisoes_mapeamento_suporte',
      'respostas_entrevista_ouvir','avaliacoes_entrevista_ouvir'
    ) AND policyname LIKE 'test_scope_%' AND coalesce(qual,'') NOT LIKE '%is_global_test_connector%') THEN
    RAISE EXCEPTION 'Child-row policies do not protect legacy rows by owner identity.';
  END IF;

  SELECT count(*) INTO v_nullable_nuclei_count FROM information_schema.columns
  WHERE table_schema='public' AND column_name='nucleo_id' AND is_nullable='YES'
    AND table_name IN ('atividades_conectores','mapeamentos_ambientes','mapeamentos_suportes','entrevistas_ouvir');
  IF v_nullable_nuclei_count <> 4 THEN RAISE EXCEPTION 'Test record tables still require a Núcleo.'; END IF;

  IF has_function_privilege('anon','public.salvar_rascunho_entrevista_ouvir_teste(uuid,text,text,jsonb,jsonb,text,text)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.salvar_rascunho_entrevista_ouvir_teste(uuid,text,text,jsonb,jsonb,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'Test interview RPC grants are broader than authenticated access.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='descartar_pontos_conector_teste' AND NOT tgisinternal)
    OR to_regprocedure('public.salvar_rascunho_entrevista_ouvir_teste(uuid,text,text,jsonb,jsonb,text,text)') IS NULL THEN
    RAISE EXCEPTION 'Test data scoring suppression or interview flow is missing.';
  END IF;

  IF to_regprocedure('public.salvar_mapeamento_ambiente_teste_sem_nucleo(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid)') IS NULL
    OR to_regprocedure('public.salvar_mapeamento_ambiente_teste_global(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid,text)') IS NOT NULL THEN
    RAISE EXCEPTION 'The NULL-Nucleus test environment RPC is missing or the unsafe legacy RPC remains.';
  END IF;
  IF NOT has_function_privilege('authenticated','public.salvar_mapeamento_ambiente_teste_sem_nucleo(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid)','EXECUTE')
    OR has_function_privilege('anon','public.salvar_mapeamento_ambiente_teste_sem_nucleo(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid)','EXECUTE')
    OR has_function_privilege('service_role','public.salvar_mapeamento_ambiente_teste_sem_nucleo(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'The NULL-Nucleus environment RPC grants are broader than authenticated access.';
  END IF;
  SELECT pg_get_functiondef('public.salvar_mapeamento_ambiente_teste_sem_nucleo(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid)'::regprocedure)
    INTO v_test_rpc;
  IF v_test_rpc ILIKE '%rota.mapeamento_nucleo_id%' OR v_test_rpc ILIKE '%nucleos_territoriais%' THEN
    RAISE EXCEPTION 'The test environment RPC must not select or set a real Nucleus.';
  END IF;
  SELECT pg_get_functiondef('private.current_nucleo_id()'::regprocedure) INTO v_scope_function;
  IF v_scope_function ILIKE '%rota.mapeamento_nucleo_id%' THEN
    RAISE EXCEPTION 'The active user must not override their nucleus with a session setting.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='marcar_ambiente_teste' AND NOT tgisinternal)
    OR NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='mapeamentos_ambientes_test_scope_idx') THEN
    RAISE EXCEPTION 'Environment test marking or scoped test index is missing.';
  END IF;
END;
$$;

ROLLBACK;
