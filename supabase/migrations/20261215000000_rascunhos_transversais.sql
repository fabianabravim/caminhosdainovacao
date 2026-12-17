BEGIN;

DO $$
BEGIN
  IF to_regprocedure('private.is_global_test_connector(uuid)') IS NULL
     OR to_regprocedure('private.current_nucleo_id()') IS NULL
     OR to_regprocedure('private.validar_catalogo_suporte(public.tipo_suporte_mapeado,jsonb,integer,boolean)') IS NULL
     OR to_regclass('public.evidencias_fotograficas') IS NULL
     OR to_regclass('public.atividades_conectores') IS NULL
     OR to_regclass('public.mapeamentos_ambientes') IS NULL
     OR to_regclass('public.respostas_mapeamento_ambiente') IS NULL
     OR to_regclass('public.revisoes_mapeamento_ambiente') IS NULL
     OR to_regclass('public.mapeamentos_suportes') IS NULL
     OR to_regclass('public.respostas_mapeamento_suporte') IS NULL
     OR to_regclass('public.revisoes_mapeamento_suporte') IS NULL
     OR to_regclass('private.suporte_operacoes') IS NULL
     OR to_regclass('private.mapeamento_operacoes') IS NULL
     OR to_regclass('public.pontuacoes_missoes') IS NULL THEN
    RAISE EXCEPTION 'Dependências ausentes ou incompatíveis para os rascunhos transversais.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'atividades_conectores' AND column_name = 'dados_especificos'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'evidencias_fotograficas' AND column_name = 'suporte_id'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'atividades_conectores' AND column_name = 'is_test'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'mapeamentos_ambientes' AND column_name = 'is_test'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'mapeamentos_suportes' AND column_name = 'is_test'
  ) THEN
    RAISE EXCEPTION 'As migrations-base de atividades ou evidências ainda não foram aplicadas.';
  END IF;
END;
$$;

-- Fail closed on schema drift and pre-existing objects with the new names.
DO $$
DECLARE v_incompatibles text;
BEGIN
  IF to_regprocedure('private.has_role(uuid,public.app_role)') IS NULL
    OR to_regprocedure('private.validar_campos_obrigatorios_atividade()') IS NULL
    OR to_regprocedure('private.validar_campos_obrigatorios_mapeamento_ambiente()') IS NULL
    OR to_regprocedure('private.validar_campos_obrigatorios_mapeamento_suporte()') IS NULL
    OR to_regprocedure('gen_random_uuid()') IS NULL
    OR pg_get_function_result('private.is_global_test_connector(uuid)'::regprocedure) <> 'boolean'
    OR pg_get_function_result('private.current_nucleo_id()'::regprocedure) <> 'text'
    OR pg_get_function_result('private.has_role(uuid,public.app_role)'::regprocedure) <> 'boolean'
    OR pg_get_function_result('private.validar_catalogo_suporte(public.tipo_suporte_mapeado,jsonb,integer,boolean)'::regprocedure) <> 'void'
    OR (SELECT l.lanname <> 'plpgsql' FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang
        WHERE p.oid='private.validar_catalogo_suporte(public.tipo_suporte_mapeado,jsonb,integer,boolean)'::regprocedure) THEN
    RAISE EXCEPTION 'Signature or language of a required security/validation function is incompatible.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang
    WHERE p.oid IN (
      to_regprocedure('private.validar_campos_obrigatorios_atividade()'),
      to_regprocedure('private.validar_campos_obrigatorios_mapeamento_ambiente()'),
      to_regprocedure('private.validar_campos_obrigatorios_mapeamento_suporte()')
    ) AND (pg_get_function_result(p.oid)<>'trigger' OR l.lanname<>'plpgsql')
  ) THEN
    RAISE EXCEPTION 'An existing validator function has an incompatible return type or language.';
  END IF;
  IF position('NEW.observacoes' IN pg_get_functiondef(
       'private.validar_campos_obrigatorios_atividade()'::regprocedure)) = 0
    OR position('NEW.evidencias_ids' IN pg_get_functiondef(
       'private.validar_campos_obrigatorios_atividade()'::regprocedure)) = 0
    OR position('e.autor_id' IN pg_get_functiondef(
       'private.validar_campos_obrigatorios_atividade()'::regprocedure)) = 0
    OR position('NEW.respostas' IN pg_get_functiondef(
       'private.validar_campos_obrigatorios_mapeamento_ambiente()'::regprocedure)) = 0
    OR position('e.mapeamento_id' IN pg_get_functiondef(
       'private.validar_campos_obrigatorios_mapeamento_ambiente()'::regprocedure)) = 0
    OR position('NEW.respostas' IN pg_get_functiondef(
       'private.validar_campos_obrigatorios_mapeamento_suporte()'::regprocedure)) = 0
    OR position('e.suporte_id' IN pg_get_functiondef(
       'private.validar_campos_obrigatorios_mapeamento_suporte()'::regprocedure)) = 0 THEN
    RAISE EXCEPTION 'A validator function body diverges from the reviewed baseline; reconcile it before replacing it.';
  END IF;

  SELECT string_agg(format('%I.%I.%I expected %I.%I, found %s.%s',
      e.table_schema,e.table_name,e.column_name,e.expected_udt_schema,e.expected_udt_name,
      coalesce(c.udt_schema,'missing'),coalesce(c.udt_name,'missing')), ', ')
    INTO v_incompatibles
  FROM (VALUES
    ('public','atividades_conectores','id','pg_catalog','uuid'),
    ('public','atividades_conectores','conector_id','pg_catalog','uuid'),
    ('public','atividades_conectores','nucleo_id','pg_catalog','text'),
    ('public','atividades_conectores','status','pg_catalog','text'),
    ('public','atividades_conectores','observacoes','pg_catalog','text'),
    ('public','atividades_conectores','evidencias_ids','pg_catalog','_uuid'),
    ('public','atividades_conectores','dados_especificos','pg_catalog','jsonb'),
    ('public','atividades_conectores','is_test','pg_catalog','bool'),
    ('public','evidencias_fotograficas','id','pg_catalog','uuid'),
    ('public','evidencias_fotograficas','autor_id','pg_catalog','uuid'),
    ('public','evidencias_fotograficas','caminho','pg_catalog','text'),
    ('public','evidencias_fotograficas','pronta','pg_catalog','bool'),
    ('public','evidencias_fotograficas','atividade_id','pg_catalog','uuid'),
    ('public','evidencias_fotograficas','mapeamento_id','pg_catalog','uuid'),
    ('public','evidencias_fotograficas','suporte_id','pg_catalog','uuid'),
    ('public','mapeamentos_ambientes','id','pg_catalog','uuid'),
    ('public','mapeamentos_ambientes','conector_id','pg_catalog','uuid'),
    ('public','mapeamentos_ambientes','nucleo_id','pg_catalog','text'),
    ('public','mapeamentos_ambientes','status','pg_catalog','text'),
    ('public','mapeamentos_ambientes','evidencias_ids','pg_catalog','_uuid'),
    ('public','mapeamentos_ambientes','is_test','pg_catalog','bool'),
    ('public','respostas_mapeamento_ambiente','mapeamento_id','pg_catalog','uuid'),
    ('public','respostas_mapeamento_ambiente','respostas','pg_catalog','jsonb'),
    ('public','revisoes_mapeamento_ambiente','mapeamento_id','pg_catalog','uuid'),
    ('public','mapeamentos_suportes','id','pg_catalog','uuid'),
    ('public','mapeamentos_suportes','conector_id','pg_catalog','uuid'),
    ('public','mapeamentos_suportes','nucleo_id','pg_catalog','text'),
    ('public','mapeamentos_suportes','status','pg_catalog','text'),
    ('public','mapeamentos_suportes','evidencias_ids','pg_catalog','_uuid'),
    ('public','mapeamentos_suportes','is_test','pg_catalog','bool'),
    ('public','respostas_mapeamento_suporte','suporte_id','pg_catalog','uuid'),
    ('public','respostas_mapeamento_suporte','respostas','pg_catalog','jsonb'),
    ('public','revisoes_mapeamento_suporte','suporte_id','pg_catalog','uuid'),
    ('private','mapeamento_operacoes','autor_id','pg_catalog','uuid'),
    ('private','mapeamento_operacoes','mapeamento_id','pg_catalog','uuid'),
    ('private','suporte_operacoes','autor_id','pg_catalog','uuid'),
    ('private','suporte_operacoes','suporte_id','pg_catalog','uuid'),
    ('public','pontuacoes_missoes','referencia_id','pg_catalog','uuid'),
    ('public','pontuacoes_missoes','referencia_tipo','pg_catalog','text')
  ) AS e(table_schema,table_name,column_name,expected_udt_schema,expected_udt_name)
  LEFT JOIN information_schema.columns c
    ON c.table_schema=e.table_schema AND c.table_name=e.table_name AND c.column_name=e.column_name
  WHERE c.column_name IS NULL OR c.udt_schema<>e.expected_udt_schema OR c.udt_name<>e.expected_udt_name;
  IF v_incompatibles IS NOT NULL THEN
    RAISE EXCEPTION 'Required columns are missing or incompatible: %', v_incompatibles;
  END IF;

  IF to_regclass('private.rascunho_cancelamento_jobs') IS NOT NULL
    OR to_regclass('private.rascunho_cancelamento_arquivos') IS NOT NULL
    OR EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.proname IN (
        'cancelar_rascunho_formulario',
        'listar_arquivos_cancelamento_rascunho',
        'listar_cancelamentos_arquivos_rascunho_pendentes',
        'confirmar_remocao_arquivo_cancelamento_rascunho')) THEN
    RAISE EXCEPTION 'A transverse cancellation object already exists; reconcile it before applying this migration.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_trigger t
    WHERE NOT t.tgisinternal AND t.tgname IN (
      'validar_campos_obrigatorios_atividade',
      'validar_campos_obrigatorios_mapeamento_ambiente',
      'validar_campos_obrigatorios_mapeamento_suporte'
    ) AND (
      (t.tgname='validar_campos_obrigatorios_atividade' AND (
        t.tgrelid IS DISTINCT FROM 'public.atividades_conectores'::regclass
        OR t.tgfoid IS DISTINCT FROM to_regprocedure('private.validar_campos_obrigatorios_atividade()')
        OR t.tgenabled <> 'O' OR t.tgtype <> 23
        OR position('UPDATE OF observacoes, evidencias_ids' IN pg_get_triggerdef(t.oid)) = 0))
      OR (t.tgname='validar_campos_obrigatorios_mapeamento_ambiente' AND (
        t.tgrelid IS DISTINCT FROM 'public.respostas_mapeamento_ambiente'::regclass
        OR t.tgfoid IS DISTINCT FROM to_regprocedure('private.validar_campos_obrigatorios_mapeamento_ambiente()')
        OR t.tgenabled <> 'O' OR t.tgtype <> 5 OR NOT t.tgdeferrable OR NOT t.tginitdeferred))
      OR (t.tgname='validar_campos_obrigatorios_mapeamento_suporte' AND (
        t.tgrelid IS DISTINCT FROM 'public.respostas_mapeamento_suporte'::regclass
        OR t.tgfoid IS DISTINCT FROM to_regprocedure('private.validar_campos_obrigatorios_mapeamento_suporte()')
        OR t.tgenabled <> 'O' OR t.tgtype <> 5 OR NOT t.tgdeferrable OR NOT t.tginitdeferred))
    )
  ) THEN
    RAISE EXCEPTION 'An existing validation trigger conflicts with the expected table, function or behavior.';
  END IF;
END;
$$;

-- This queue contains only outstanding file cleanup. Completed jobs are
-- removed after the final confirmation so they cannot block Auth deletion.
CREATE TABLE private.rascunho_cancelamento_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- user_id retains a restrictive Auth FK only while storage cleanup is pending.
  -- owner_user_id is an immutable audit identifier and intentionally has no Auth FK.
  owner_user_id uuid NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  tipo text NOT NULL CHECK (tipo IN ('atividade', 'ambiente', 'suporte')),
  registro_id uuid NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  concluido_em timestamptz,
  CHECK ((user_id IS NULL) = (concluido_em IS NOT NULL)),
  UNIQUE (owner_user_id, tipo, registro_id)
);

CREATE TABLE private.rascunho_cancelamento_arquivos (
  job_id uuid NOT NULL REFERENCES private.rascunho_cancelamento_jobs(id) ON DELETE CASCADE,
  bucket_id text NOT NULL CHECK (bucket_id IN ('evidencias-fotograficas', 'ouvir-documentos')),
  object_path text NOT NULL,
  removido_em timestamptz,
  PRIMARY KEY (job_id, bucket_id, object_path)
);

REVOKE ALL ON TABLE private.rascunho_cancelamento_jobs, private.rascunho_cancelamento_arquivos
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.validar_campos_obrigatorios_atividade()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_fotos integer;
BEGIN
  IF NEW.status = 'rascunho' THEN RETURN NEW; END IF;
  IF btrim(coalesce(NEW.observacoes, '')) = '' THEN
    RAISE EXCEPTION 'Preencha Observações Finais (Caderno de Campo) antes de enviar o registro.';
  END IF;
  IF coalesce(cardinality(NEW.evidencias_ids), 0) < 1 THEN
    RAISE EXCEPTION 'Anexe pelo menos uma evidência fotográfica antes de enviar o registro.';
  END IF;
  SELECT count(*) INTO v_fotos
  FROM public.evidencias_fotograficas AS e
  WHERE e.id = ANY(NEW.evidencias_ids) AND e.autor_id = NEW.conector_id AND e.pronta
    AND (e.atividade_id IS NULL OR e.atividade_id = NEW.id)
    AND e.mapeamento_id IS NULL AND e.suporte_id IS NULL;
  IF v_fotos <> cardinality(NEW.evidencias_ids) THEN
    RAISE EXCEPTION 'Confira as evidências fotográficas antes de enviar o registro.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.validar_campos_obrigatorios_mapeamento_ambiente()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_status text; v_fotos integer;
BEGIN
  SELECT m.status INTO v_status FROM public.mapeamentos_ambientes m WHERE m.id = NEW.mapeamento_id;
  IF v_status = 'rascunho' THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.respostas -> 'observacoes') IS DISTINCT FROM 'string'
    OR btrim(coalesce(NEW.respostas ->> 'observacoes', '')) = '' THEN
    RAISE EXCEPTION 'Preencha Observações Finais (Caderno de Campo) antes de enviar o cadastro.';
  END IF;
  SELECT count(*) INTO v_fotos FROM public.evidencias_fotograficas e
  WHERE e.mapeamento_id = NEW.mapeamento_id AND e.pronta;
  IF v_fotos < 1 THEN RAISE EXCEPTION 'Anexe pelo menos uma evidência fotográfica antes de enviar o cadastro.'; END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.validar_campos_obrigatorios_mapeamento_suporte()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE v_status text; v_fotos integer;
BEGIN
  SELECT m.status INTO v_status FROM public.mapeamentos_suportes m WHERE m.id = NEW.suporte_id;
  IF v_status = 'rascunho' THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.respostas -> 'cadernoCampo') IS DISTINCT FROM 'string'
    OR nullif(btrim(NEW.respostas ->> 'cadernoCampo'), '') IS NULL THEN
    RAISE EXCEPTION 'Preencha Observações Finais (Caderno de Campo) antes de enviar o cadastro.';
  END IF;
  SELECT count(*) INTO v_fotos FROM public.evidencias_fotograficas e
  WHERE e.suporte_id = NEW.suporte_id AND e.pronta;
  IF v_fotos < 1 THEN RAISE EXCEPTION 'Anexe pelo menos uma evidência fotográfica antes de enviar o cadastro.'; END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validar_campos_obrigatorios_atividade() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.validar_campos_obrigatorios_mapeamento_ambiente() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.validar_campos_obrigatorios_mapeamento_suporte() FROM PUBLIC, anon, authenticated;

-- Keep the existing support catalog validation, relaxing only the requirement
-- for a non-empty field when saving (not submitting) a draft. Abort on drift.
DO $$
DECLARE v_definition text; v_updated text;
BEGIN
  v_definition := pg_get_functiondef(
    'private.validar_catalogo_suporte(public.tipo_suporte_mapeado,jsonb,integer,boolean)'::regprocedure
  );
  v_updated := replace(v_definition,
    'IF jsonb_typeof(p_respostas -> ''cadernoCampo'') IS DISTINCT FROM ''string''',
    'IF (p_respostas ? ''cadernoCampo'' AND jsonb_typeof(p_respostas -> ''cadernoCampo'') IS DISTINCT FROM ''string'')');
  v_updated := replace(v_updated,
    'OR nullif(btrim(p_respostas ->> ''cadernoCampo''), '''') IS NULL',
    'OR (p_enviar AND nullif(btrim(p_respostas ->> ''cadernoCampo''), '''') IS NULL)');
  IF v_updated = v_definition
    OR position('IF (p_respostas ? ''cadernoCampo'' AND jsonb_typeof(p_respostas -> ''cadernoCampo'')' IN v_updated) = 0
    OR position('OR (p_enviar AND nullif(btrim(p_respostas ->> ''cadernoCampo''), '''') IS NULL)' IN v_updated) = 0 THEN
    RAISE EXCEPTION 'A validação do catálogo de Suporte diverge; revisão manual necessária antes de permitir rascunhos incompletos.';
  END IF;
  EXECUTE v_updated;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger t
    WHERE t.tgrelid='public.atividades_conectores'::regclass
      AND t.tgname='validar_campos_obrigatorios_atividade' AND NOT t.tgisinternal
      AND position('UPDATE OF observacoes, evidencias_ids, status' IN pg_get_triggerdef(t.oid)) = 0
  ) THEN
    DROP TRIGGER validar_campos_obrigatorios_atividade ON public.atividades_conectores;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.atividades_conectores'::regclass AND tgname='validar_campos_obrigatorios_atividade' AND NOT tgisinternal) THEN
    CREATE TRIGGER validar_campos_obrigatorios_atividade
    BEFORE INSERT OR UPDATE OF observacoes, evidencias_ids, status ON public.atividades_conectores
    FOR EACH ROW EXECUTE FUNCTION private.validar_campos_obrigatorios_atividade();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.respostas_mapeamento_ambiente'::regclass AND tgname='validar_campos_obrigatorios_mapeamento_ambiente' AND NOT tgisinternal) THEN
    CREATE CONSTRAINT TRIGGER validar_campos_obrigatorios_mapeamento_ambiente
    AFTER INSERT ON public.respostas_mapeamento_ambiente DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION private.validar_campos_obrigatorios_mapeamento_ambiente();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.respostas_mapeamento_suporte'::regclass AND tgname='validar_campos_obrigatorios_mapeamento_suporte' AND NOT tgisinternal) THEN
    CREATE CONSTRAINT TRIGGER validar_campos_obrigatorios_mapeamento_suporte
    AFTER INSERT ON public.respostas_mapeamento_suporte DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION private.validar_campos_obrigatorios_mapeamento_suporte();
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancelar_rascunho_formulario(p_tipo text, p_registro_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid(); v_nucleo text; v_owner uuid; v_status text; v_is_test boolean;
  v_job uuid; v_evidencias uuid[] := '{}'::uuid[]; v_caminho text; v_path text;
  v_docs jsonb := '[]'::jsonb; v_doc jsonb;
BEGIN
  IF v_user IS NULL OR p_registro_id IS NULL OR p_tipo IS NULL OR p_tipo NOT IN ('atividade','ambiente','suporte') THEN
    RAISE EXCEPTION 'Solicitação de cancelamento inválida.' USING ERRCODE = '42501';
  END IF;
  IF NOT private.has_role(v_user, 'CONECTOR') OR private.has_role(v_user, 'COORDENACAO')
     OR private.has_role(v_user, 'ADMINISTRADOR')
     OR NOT EXISTS (SELECT 1 FROM public.perfis p WHERE p.user_id = v_user AND p.ativo) THEN
    RAISE EXCEPTION 'Somente o Conector responsável pode cancelar este rascunho.' USING ERRCODE = '42501';
  END IF;

  SELECT j.id INTO v_job FROM private.rascunho_cancelamento_jobs j
  WHERE j.user_id = v_user AND j.tipo = p_tipo AND j.registro_id = p_registro_id;
  IF FOUND THEN RETURN v_job; END IF;

  IF p_tipo = 'atividade' THEN
    SELECT a.conector_id, a.nucleo_id, a.status, coalesce(a.is_test,false), coalesce(a.evidencias_ids,'{}'::uuid[]), a.dados_especificos
      INTO v_owner, v_nucleo, v_status, v_is_test, v_evidencias, v_docs
    FROM public.atividades_conectores a WHERE a.id = p_registro_id FOR UPDATE;
  ELSIF p_tipo = 'ambiente' THEN
    SELECT a.conector_id, a.nucleo_id, a.status, coalesce(a.is_test,false), coalesce(a.evidencias_ids,'{}'::uuid[])
      INTO v_owner, v_nucleo, v_status, v_is_test, v_evidencias
    FROM public.mapeamentos_ambientes a WHERE a.id = p_registro_id FOR UPDATE;
  ELSE
    SELECT a.conector_id, a.nucleo_id, a.status, coalesce(a.is_test,false), coalesce(a.evidencias_ids,'{}'::uuid[])
      INTO v_owner, v_nucleo, v_status, v_is_test, v_evidencias
    FROM public.mapeamentos_suportes a WHERE a.id = p_registro_id FOR UPDATE;
  END IF;
  IF v_owner IS DISTINCT FROM v_user OR v_status IS DISTINCT FROM 'rascunho' THEN
    RAISE EXCEPTION 'Somente rascunhos próprios podem ser cancelados.' USING ERRCODE = '42501';
  END IF;
  IF (private.is_global_test_connector(v_user) AND (NOT v_is_test OR v_nucleo IS NOT NULL))
     OR (NOT private.is_global_test_connector(v_user) AND (v_is_test OR v_nucleo IS DISTINCT FROM private.current_nucleo_id())) THEN
    RAISE EXCEPTION 'O rascunho não pertence ao escopo territorial desta conta.' USING ERRCODE = '42501';
  END IF;

  IF cardinality(v_evidencias) > 0 AND (
    SELECT count(*) FROM public.evidencias_fotograficas e
    WHERE e.id=ANY(v_evidencias) AND e.autor_id=v_user AND (
      (p_tipo='atividade' AND (e.atividade_id IS NULL OR e.atividade_id=p_registro_id)
        AND e.mapeamento_id IS NULL AND e.suporte_id IS NULL)
      OR (p_tipo='ambiente' AND (e.mapeamento_id IS NULL OR e.mapeamento_id=p_registro_id)
        AND e.atividade_id IS NULL AND e.suporte_id IS NULL)
      OR (p_tipo='suporte' AND (e.suporte_id IS NULL OR e.suporte_id=p_registro_id)
        AND e.atividade_id IS NULL AND e.mapeamento_id IS NULL)
    )
  ) <> cardinality(v_evidencias) THEN
    RAISE EXCEPTION 'Uma ou mais evidências não pertencem ao responsável pelo rascunho.' USING ERRCODE='42501';
  END IF;

  IF p_tipo = 'ambiente' AND EXISTS (SELECT 1 FROM public.revisoes_mapeamento_ambiente r WHERE r.mapeamento_id=p_registro_id) THEN
    RAISE EXCEPTION 'Este cadastro possui histórico de revisão e não pode ser cancelado.' USING ERRCODE = '23503';
  ELSIF p_tipo = 'suporte' AND EXISTS (SELECT 1 FROM public.revisoes_mapeamento_suporte r WHERE r.suporte_id=p_registro_id) THEN
    RAISE EXCEPTION 'Este cadastro possui histórico de revisão e não pode ser cancelado.' USING ERRCODE = '23503';
  ELSIF p_tipo = 'atividade' AND EXISTS (
    SELECT 1 FROM public.pontuacoes_missoes p WHERE p.referencia_id=p_registro_id
  ) THEN
    RAISE EXCEPTION 'Este registro possui pontuação vinculada e não pode ser cancelado.' USING ERRCODE = '23503';
  END IF;
  IF p_tipo IN ('ambiente','suporte') AND EXISTS (
    SELECT 1 FROM public.pontuacoes_missoes p
    WHERE p.referencia_id=p_registro_id
      AND p.referencia_tipo = CASE p_tipo WHEN 'ambiente' THEN 'mapeamento_ambiente' ELSE 'mapeamento_suporte' END
  ) THEN
    RAISE EXCEPTION 'Este registro possui pontos vinculados e nÃ£o pode ser cancelado.' USING ERRCODE = '23503';
  END IF;

  INSERT INTO private.rascunho_cancelamento_jobs(owner_user_id,user_id,tipo,registro_id)
  VALUES(v_user,v_user,p_tipo,p_registro_id) RETURNING id INTO v_job;

  FOR v_caminho IN
    SELECT DISTINCT e.caminho FROM public.evidencias_fotograficas e
    WHERE e.autor_id=v_user AND (
      (p_tipo='atividade' AND ((e.id=ANY(v_evidencias) AND (e.atividade_id IS NULL OR e.atividade_id=p_registro_id)
        AND e.mapeamento_id IS NULL AND e.suporte_id IS NULL) OR e.atividade_id=p_registro_id))
      OR (p_tipo='ambiente' AND ((e.id=ANY(v_evidencias) AND (e.mapeamento_id IS NULL OR e.mapeamento_id=p_registro_id)
        AND e.atividade_id IS NULL AND e.suporte_id IS NULL) OR e.mapeamento_id=p_registro_id))
      OR (p_tipo='suporte' AND ((e.id=ANY(v_evidencias) AND (e.suporte_id IS NULL OR e.suporte_id=p_registro_id)
        AND e.atividade_id IS NULL AND e.mapeamento_id IS NULL) OR e.suporte_id=p_registro_id))
    )
  LOOP
    IF v_caminho IS NULL OR v_caminho NOT LIKE v_user::text || '/%' OR v_caminho LIKE '%..%' THEN
      RAISE EXCEPTION 'Um arquivo associado ao rascunho possui caminho invÃ¡lido; cancelamento interrompido.';
    END IF;
    INSERT INTO private.rascunho_cancelamento_arquivos(job_id,bucket_id,object_path)
    VALUES(v_job,'evidencias-fotograficas',v_caminho) ON CONFLICT DO NOTHING;
  END LOOP;

  IF p_tipo='atividade' AND jsonb_typeof(v_docs -> 'anexos_documentos_caminhos')='array' THEN
    FOR v_doc IN SELECT value FROM jsonb_array_elements(v_docs -> 'anexos_documentos_caminhos') LOOP
      v_path := v_doc #>> '{}';
      IF v_path IS NULL OR v_path NOT LIKE v_user::text || '/atividades/' || p_registro_id::text || '/%'
        OR v_path LIKE '%..%' THEN
        RAISE EXCEPTION 'Um arquivo associado ao rascunho possui caminho inválido; cancelamento interrompido.';
      END IF;
      INSERT INTO private.rascunho_cancelamento_arquivos(job_id,bucket_id,object_path)
      VALUES(v_job,'ouvir-documentos',v_path) ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  -- Retain a completion record for audit, but release its Auth FK immediately
  -- when there are no files to clean. Pending jobs continue to block Auth deletion.
  IF NOT EXISTS (
    SELECT 1 FROM private.rascunho_cancelamento_arquivos f WHERE f.job_id=v_job
  ) THEN
    UPDATE private.rascunho_cancelamento_jobs j
    SET user_id=NULL, concluido_em=clock_timestamp()
    WHERE j.id=v_job;
  END IF;

  IF p_tipo='atividade' THEN
    DELETE FROM public.evidencias_fotograficas e WHERE e.autor_id=v_user
      AND ((e.id=ANY(v_evidencias) AND (e.atividade_id IS NULL OR e.atividade_id=p_registro_id)
        AND e.mapeamento_id IS NULL AND e.suporte_id IS NULL) OR e.atividade_id=p_registro_id);
    DELETE FROM public.atividades_conectores a WHERE a.id=p_registro_id AND a.conector_id=v_user AND a.status='rascunho';
  ELSIF p_tipo='ambiente' THEN
    DELETE FROM public.evidencias_fotograficas e WHERE e.autor_id=v_user
      AND ((e.id=ANY(v_evidencias) AND (e.mapeamento_id IS NULL OR e.mapeamento_id=p_registro_id)
        AND e.atividade_id IS NULL AND e.suporte_id IS NULL) OR e.mapeamento_id=p_registro_id);
    DELETE FROM private.mapeamento_operacoes WHERE autor_id=v_user AND mapeamento_id=p_registro_id;
    DELETE FROM public.revisoes_mapeamento_ambiente WHERE mapeamento_id=p_registro_id;
    DELETE FROM public.respostas_mapeamento_ambiente WHERE mapeamento_id=p_registro_id;
    DELETE FROM public.mapeamentos_ambientes WHERE id=p_registro_id AND conector_id=v_user AND status='rascunho';
  ELSE
    DELETE FROM public.evidencias_fotograficas e WHERE e.autor_id=v_user
      AND ((e.id=ANY(v_evidencias) AND (e.suporte_id IS NULL OR e.suporte_id=p_registro_id)
        AND e.atividade_id IS NULL AND e.mapeamento_id IS NULL) OR e.suporte_id=p_registro_id);
    DELETE FROM private.suporte_operacoes WHERE autor_id=v_user AND suporte_id=p_registro_id;
    DELETE FROM public.revisoes_mapeamento_suporte WHERE suporte_id=p_registro_id;
    DELETE FROM public.respostas_mapeamento_suporte WHERE suporte_id=p_registro_id;
    DELETE FROM public.mapeamentos_suportes WHERE id=p_registro_id AND conector_id=v_user AND status='rascunho';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'O rascunho mudou de situação e não foi cancelado.' USING ERRCODE='40001'; END IF;
  RETURN v_job;
END;
$$;

CREATE OR REPLACE FUNCTION public.listar_arquivos_cancelamento_rascunho(p_job_id uuid)
RETURNS TABLE(bucket_id text, object_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT f.bucket_id, f.object_path FROM private.rascunho_cancelamento_arquivos f
  JOIN private.rascunho_cancelamento_jobs j ON j.id=f.job_id
  WHERE j.id=p_job_id AND j.user_id=auth.uid() AND j.concluido_em IS NULL
    AND f.removido_em IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.listar_cancelamentos_arquivos_rascunho_pendentes()
RETURNS TABLE(job_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT DISTINCT j.id FROM private.rascunho_cancelamento_jobs j
  JOIN private.rascunho_cancelamento_arquivos f ON f.job_id=j.id
  WHERE j.user_id=auth.uid() AND j.concluido_em IS NULL AND f.removido_em IS NULL
  ORDER BY j.id;
$$;

CREATE OR REPLACE FUNCTION public.confirmar_remocao_arquivo_cancelamento_rascunho(
  p_job_id uuid, p_bucket_id text, p_object_path text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_job_id uuid;
BEGIN
  UPDATE private.rascunho_cancelamento_arquivos f SET removido_em=clock_timestamp()
  FROM private.rascunho_cancelamento_jobs j
  WHERE f.job_id=p_job_id AND f.bucket_id=p_bucket_id AND f.object_path=p_object_path
    AND f.removido_em IS NULL AND j.id=f.job_id AND j.user_id IS NOT NULL
    AND j.concluido_em IS NULL
  RETURNING f.job_id INTO v_job_id;
  IF v_job_id IS NULL THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM private.rascunho_cancelamento_arquivos f
    WHERE f.job_id=v_job_id AND f.removido_em IS NULL
  ) THEN
    UPDATE private.rascunho_cancelamento_jobs j
    SET user_id=NULL, concluido_em=clock_timestamp()
    WHERE j.id=v_job_id AND j.user_id IS NOT NULL AND j.concluido_em IS NULL;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.cancelar_rascunho_formulario(text,uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.cancelar_rascunho_formulario(text,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.listar_arquivos_cancelamento_rascunho(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.listar_arquivos_cancelamento_rascunho(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.listar_cancelamentos_arquivos_rascunho_pendentes() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.listar_cancelamentos_arquivos_rascunho_pendentes() TO authenticated;
REVOKE ALL ON FUNCTION public.confirmar_remocao_arquivo_cancelamento_rascunho(uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirmar_remocao_arquivo_cancelamento_rascunho(uuid,text,text) TO service_role;

COMMIT;
