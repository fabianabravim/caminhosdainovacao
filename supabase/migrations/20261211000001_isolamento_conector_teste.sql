BEGIN;

-- The sole global test identity is resolved by the existing global_test_scope flag.
CREATE OR REPLACE FUNCTION private.is_global_test_connector(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p_user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.conectores_autorizados a
    JOIN public.perfis p ON p.user_id = a.claimed_by
    WHERE a.claimed_by = p_user_id AND lower(a.email) = 'conector.caminhosdainovacao@gmail.com'
      AND a.role = 'CONECTOR' AND a.ativo
      AND a.global_test_scope AND p.ativo AND p.nucleo_id IS NULL
      AND private.has_role(p_user_id, 'CONECTOR')
      AND NOT private.has_role(p_user_id, 'COORDENACAO')
      AND NOT private.has_role(p_user_id, 'ADMINISTRADOR')
  );
$$;
CREATE OR REPLACE FUNCTION private.is_global_test_connector()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.is_global_test_connector(auth.uid());
$$;
REVOKE ALL ON FUNCTION private.is_global_test_connector(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_global_test_connector() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_global_test_connector(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_global_test_connector() TO authenticated, service_role;

-- Bind the already-confirmed account to the operational role only. No user is created here.
DO $$
DECLARE v_user uuid; v_count integer; v_authorized_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM auth.users
    WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com' AND email_confirmed_at IS NOT NULL;
  SELECT id INTO v_user FROM auth.users
    WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com' AND email_confirmed_at IS NOT NULL;
  IF v_count <> 1 THEN RAISE EXCEPTION 'Expected exactly one confirmed test account, found %.', v_count; END IF;
  SELECT count(*) INTO v_authorized_count FROM public.conectores_autorizados
    WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com';
  IF v_authorized_count <> 1 THEN RAISE EXCEPTION 'Expected exactly one authorized test account row, found %.', v_authorized_count; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.conectores_autorizados
    WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com'
      AND ativo AND claimed_by = v_user AND nucleo_id IS NULL
  ) THEN
    RAISE EXCEPTION 'The test account must already be active, claimed by its confirmed identity, and unassigned to a Nucleus.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.perfis WHERE user_id = v_user AND ativo AND nucleo_id IS NULL
  ) THEN
    RAISE EXCEPTION 'The test account profile must already be active and unassigned to a Nucleus.';
  END IF;
  UPDATE public.conectores_autorizados SET role = 'CONECTOR', global_test_scope = true
    WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com'
      AND ativo AND claimed_by = v_user AND nucleo_id IS NULL;
  DELETE FROM public.user_roles WHERE user_id = v_user AND role <> 'CONECTOR';
  INSERT INTO public.user_roles(user_id, role) VALUES (v_user, 'CONECTOR')
    ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

ALTER TABLE public.atividades_conectores ALTER COLUMN nucleo_id DROP NOT NULL;
ALTER TABLE public.mapeamentos_ambientes ALTER COLUMN nucleo_id DROP NOT NULL;
ALTER TABLE public.mapeamentos_suportes ALTER COLUMN nucleo_id DROP NOT NULL;
ALTER TABLE public.entrevistas_ouvir ALTER COLUMN nucleo_id DROP NOT NULL;
ALTER TABLE public.atividades_conectores ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.mapeamentos_ambientes ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.mapeamentos_suportes ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.entrevistas_ouvir ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.evidencias_fotograficas ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.respostas_mapeamento_ambiente ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.revisoes_mapeamento_ambiente ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.respostas_mapeamento_suporte ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.revisoes_mapeamento_suporte ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.respostas_entrevista_ouvir ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
ALTER TABLE public.avaliacoes_entrevista_ouvir ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION private.marcar_registro_teste()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid; v_is_test boolean; v_alteracoes jsonb;
BEGIN
  v_owner := nullif(to_jsonb(NEW) ->> CASE WHEN TG_TABLE_NAME = 'evidencias_fotograficas' THEN 'autor_id' ELSE 'conector_id' END,'')::uuid;
  v_is_test := private.is_global_test_connector(v_owner);
  v_alteracoes := jsonb_build_object('is_test', v_is_test);
  IF v_is_test THEN
    IF TG_TABLE_NAME <> 'evidencias_fotograficas' THEN
      v_alteracoes := v_alteracoes || jsonb_build_object('nucleo_id', NULL);
    END IF;
    IF TG_TABLE_NAME = 'atividades_conectores' THEN
      v_alteracoes := v_alteracoes || jsonb_build_object('demonstrativo', true);
    END IF;
    IF TG_TABLE_NAME <> 'evidencias_fotograficas'
      AND nullif(to_jsonb(NEW) ->> 'conector_participante_id','') IS NOT NULL THEN
      RAISE EXCEPTION 'Test account activities must be submitted individually.' USING ERRCODE = '42501';
    END IF;
  END IF;
  NEW := jsonb_populate_record(NEW, v_alteracoes);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.marcar_registro_teste() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER zz_marcar_atividade_teste BEFORE INSERT OR UPDATE ON public.atividades_conectores
  FOR EACH ROW EXECUTE FUNCTION private.marcar_registro_teste();
CREATE TRIGGER marcar_ambiente_teste BEFORE INSERT OR UPDATE ON public.mapeamentos_ambientes
  FOR EACH ROW EXECUTE FUNCTION private.marcar_registro_teste();
CREATE TRIGGER marcar_suporte_teste BEFORE INSERT OR UPDATE ON public.mapeamentos_suportes
  FOR EACH ROW EXECUTE FUNCTION private.marcar_registro_teste();
CREATE TRIGGER marcar_entrevista_teste BEFORE INSERT OR UPDATE ON public.entrevistas_ouvir
  FOR EACH ROW EXECUTE FUNCTION private.marcar_registro_teste();
CREATE TRIGGER marcar_evidencia_teste BEFORE INSERT OR UPDATE ON public.evidencias_fotograficas
  FOR EACH ROW EXECUTE FUNCTION private.marcar_registro_teste();

CREATE OR REPLACE FUNCTION private.marcar_filho_registro_teste()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_parent uuid; v_owner uuid; v_is_test boolean;
BEGIN
  v_parent := nullif(to_jsonb(NEW) ->> CASE
    WHEN TG_TABLE_NAME IN ('respostas_mapeamento_ambiente','revisoes_mapeamento_ambiente') THEN 'mapeamento_id'
    WHEN TG_TABLE_NAME IN ('respostas_mapeamento_suporte','revisoes_mapeamento_suporte') THEN 'suporte_id'
    ELSE 'entrevista_id' END,'')::uuid;
  IF TG_TABLE_NAME IN ('respostas_mapeamento_ambiente','revisoes_mapeamento_ambiente') THEN
    SELECT m.conector_id, (m.is_test OR private.is_global_test_connector(m.conector_id))
      INTO v_owner, v_is_test FROM public.mapeamentos_ambientes m WHERE m.id=v_parent;
  ELSIF TG_TABLE_NAME IN ('respostas_mapeamento_suporte','revisoes_mapeamento_suporte') THEN
    SELECT m.conector_id, (m.is_test OR private.is_global_test_connector(m.conector_id))
      INTO v_owner, v_is_test FROM public.mapeamentos_suportes m WHERE m.id=v_parent;
  ELSE
    SELECT m.conector_id, (m.is_test OR private.is_global_test_connector(m.conector_id))
      INTO v_owner, v_is_test FROM public.entrevistas_ouvir m WHERE m.id=v_parent;
  END IF;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Registro principal não encontrado.' USING ERRCODE='42501'; END IF;
  NEW := jsonb_populate_record(NEW,jsonb_build_object('is_test',coalesce(v_is_test,false)));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.marcar_filho_registro_teste() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER marcar_resposta_ambiente_teste BEFORE INSERT OR UPDATE ON public.respostas_mapeamento_ambiente
  FOR EACH ROW EXECUTE FUNCTION private.marcar_filho_registro_teste();
CREATE TRIGGER marcar_revisao_ambiente_teste BEFORE INSERT OR UPDATE ON public.revisoes_mapeamento_ambiente
  FOR EACH ROW EXECUTE FUNCTION private.marcar_filho_registro_teste();
CREATE TRIGGER marcar_resposta_suporte_teste BEFORE INSERT OR UPDATE ON public.respostas_mapeamento_suporte
  FOR EACH ROW EXECUTE FUNCTION private.marcar_filho_registro_teste();
CREATE TRIGGER marcar_revisao_suporte_teste BEFORE INSERT OR UPDATE ON public.revisoes_mapeamento_suporte
  FOR EACH ROW EXECUTE FUNCTION private.marcar_filho_registro_teste();
CREATE TRIGGER marcar_resposta_ouvir_teste BEFORE INSERT OR UPDATE ON public.respostas_entrevista_ouvir
  FOR EACH ROW EXECUTE FUNCTION private.marcar_filho_registro_teste();
CREATE TRIGGER marcar_avaliacao_ouvir_teste BEFORE INSERT OR UPDATE ON public.avaliacoes_entrevista_ouvir
  FOR EACH ROW EXECUTE FUNCTION private.marcar_filho_registro_teste();

-- RLS barriers hide test rows from every other profile, including CoordenaÃ§Ã£o.
CREATE POLICY test_scope_activities_select ON public.atividades_conectores AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT private.is_global_test_connector(conector_id) OR conector_id = auth.uid());
CREATE POLICY test_scope_activities_owner ON public.atividades_conectores FOR ALL TO authenticated
  USING (conector_id = auth.uid() AND private.is_global_test_connector())
  WITH CHECK (conector_id = auth.uid() AND private.is_global_test_connector());
CREATE POLICY test_scope_environments_select ON public.mapeamentos_ambientes AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT private.is_global_test_connector(conector_id) OR conector_id = auth.uid());
CREATE POLICY test_scope_support_select ON public.mapeamentos_suportes AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT private.is_global_test_connector(conector_id) OR conector_id = auth.uid());
CREATE POLICY test_scope_support_owner ON public.mapeamentos_suportes FOR ALL TO authenticated
  USING (conector_id = auth.uid() AND private.is_global_test_connector())
  WITH CHECK (conector_id = auth.uid() AND private.is_global_test_connector());
CREATE POLICY test_scope_interviews_select ON public.entrevistas_ouvir AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT private.is_global_test_connector(conector_id) OR conector_id = auth.uid());
CREATE POLICY test_scope_evidence_select ON public.evidencias_fotograficas AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT private.is_global_test_connector(autor_id) OR autor_id = auth.uid());
CREATE POLICY test_scope_environment_answers_select ON public.respostas_mapeamento_ambiente AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (NOT is_test AND NOT EXISTS (SELECT 1 FROM public.mapeamentos_ambientes m
      WHERE m.id=mapeamento_id AND private.is_global_test_connector(m.conector_id)))
    OR EXISTS (SELECT 1 FROM public.mapeamentos_ambientes m WHERE m.id=mapeamento_id AND m.conector_id=auth.uid())
  );
CREATE POLICY test_scope_environment_reviews_select ON public.revisoes_mapeamento_ambiente AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (NOT is_test AND NOT EXISTS (SELECT 1 FROM public.mapeamentos_ambientes m
      WHERE m.id=mapeamento_id AND private.is_global_test_connector(m.conector_id)))
    OR EXISTS (SELECT 1 FROM public.mapeamentos_ambientes m WHERE m.id=mapeamento_id AND m.conector_id=auth.uid())
  );
CREATE POLICY test_scope_support_answers_select ON public.respostas_mapeamento_suporte AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (NOT is_test AND NOT EXISTS (SELECT 1 FROM public.mapeamentos_suportes m
      WHERE m.id=suporte_id AND private.is_global_test_connector(m.conector_id)))
    OR EXISTS (SELECT 1 FROM public.mapeamentos_suportes m WHERE m.id=suporte_id AND m.conector_id=auth.uid())
  );
CREATE POLICY test_scope_support_reviews_select ON public.revisoes_mapeamento_suporte AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (NOT is_test AND NOT EXISTS (SELECT 1 FROM public.mapeamentos_suportes m
      WHERE m.id=suporte_id AND private.is_global_test_connector(m.conector_id)))
    OR EXISTS (SELECT 1 FROM public.mapeamentos_suportes m WHERE m.id=suporte_id AND m.conector_id=auth.uid())
  );
CREATE POLICY test_scope_interview_answers_select ON public.respostas_entrevista_ouvir AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (NOT is_test AND NOT EXISTS (SELECT 1 FROM public.entrevistas_ouvir m
      WHERE m.id=entrevista_id AND private.is_global_test_connector(m.conector_id)))
    OR EXISTS (SELECT 1 FROM public.entrevistas_ouvir m WHERE m.id=entrevista_id AND m.conector_id=auth.uid())
  );
CREATE POLICY test_scope_interview_reviews_select ON public.avaliacoes_entrevista_ouvir AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    (NOT is_test AND NOT EXISTS (SELECT 1 FROM public.entrevistas_ouvir m
      WHERE m.id=entrevista_id AND private.is_global_test_connector(m.conector_id)))
    OR EXISTS (SELECT 1 FROM public.entrevistas_ouvir m WHERE m.id=entrevista_id AND m.conector_id=auth.uid())
  );

CREATE OR REPLACE FUNCTION private.pode_acessar_entrevista_ouvir(p_dono uuid, p_nucleo text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, private AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.perfis p WHERE p.user_id = auth.uid() AND p.ativo
      AND ((p.user_id = p_dono AND private.has_role(auth.uid(), 'CONECTOR')
        AND ((p.nucleo_id = p_nucleo) OR (p_nucleo IS NULL AND private.is_global_test_connector())))
        OR (private.has_role(auth.uid(), 'COORDENACAO') AND p.nucleo_id = p_nucleo AND p_nucleo IS NOT NULL)
        OR private.has_role(auth.uid(), 'ADMINISTRADOR'))
  );
$$;

CREATE OR REPLACE FUNCTION public.listar_ambientes_mapeamento_global()
RETURNS TABLE (
  id uuid, nucleo_id text, nucleo_nome text, nome text, municipio text,
  tipo public.tipo_ambiente_mapeado, status text, proprio boolean, versao_atual integer,
  possivel_duplicado boolean, updated_at timestamptz, submitted_at timestamptz,
  approved_at timestamptz, evidencias_ids uuid[]
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_global_test_connector() THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Acesso restrito ao Conector global de teste.';
  END IF;
  RETURN QUERY SELECT m.id, NULL::text, 'Registro de teste'::text, m.nome, m.municipio,
    m.tipo, m.status, true, m.versao_atual, m.possivel_duplicado, m.updated_at,
    m.submitted_at, m.approved_at, coalesce(m.evidencias_ids, '{}'::uuid[])
  FROM public.mapeamentos_ambientes m WHERE m.conector_id = auth.uid()
  ORDER BY m.updated_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_ambientes_mapeamento_global() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.listar_ambientes_mapeamento_global() TO authenticated;

-- The OUVIR instruments retain the existing versioning and validation workflow.
CREATE OR REPLACE FUNCTION public.salvar_rascunho_entrevista_ouvir_teste(
  p_entrevista_id uuid, p_instrumento text, p_nucleo_id text,
  p_identificacao jsonb, p_respostas jsonb, p_caderno_campo text,
  p_versao_instrumento text
) RETURNS TABLE(entrevista_id uuid, versao integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $$
DECLARE v_id uuid; v_versao integer; v_status public.status_entrevista_ouvir;
BEGIN
  IF NOT private.is_global_test_connector() OR p_nucleo_id IS NOT NULL
    OR NOT EXISTS (SELECT 1 FROM public.perfis p WHERE p.user_id = auth.uid() AND p.ativo AND p.nucleo_id IS NULL)
    OR NOT private.has_role(auth.uid(), 'CONECTOR') THEN
    RAISE EXCEPTION 'Somente a conta operacional de teste pode salvar entrevistas sem Nucleo.' USING ERRCODE = '42501';
  END IF;
  IF p_instrumento NOT IN ('gestores_publicos','setor_produtivo','instituicoes_pesquisa_inovacao','inovadores')
    OR jsonb_typeof(p_identificacao) <> 'object' OR jsonb_typeof(p_respostas) <> 'object'
    OR p_identificacao ->> 'forma_realizacao' <> 'individual'
    OR char_length(coalesce(p_caderno_campo,'')) > 20000
    OR EXISTS (SELECT 1 FROM jsonb_each_text(p_respostas) item WHERE char_length(item.value) > 12000) THEN
    RAISE EXCEPTION 'Confira o instrumento e os dados da entrevista.';
  END IF;
  IF p_entrevista_id IS NULL THEN
    INSERT INTO public.entrevistas_ouvir(conector_id,nucleo_id,instrumento)
      VALUES(auth.uid(),NULL,p_instrumento) RETURNING id INTO v_id;
    v_versao := 1;
    INSERT INTO public.respostas_entrevista_ouvir(entrevista_id,versao,versao_instrumento,identificacao,respostas,caderno_campo)
      VALUES(v_id,v_versao,p_versao_instrumento,p_identificacao,p_respostas,coalesce(p_caderno_campo,''));
  ELSE
    SELECT e.status,e.versao_atual INTO v_status,v_versao FROM public.entrevistas_ouvir e
      WHERE e.id=p_entrevista_id AND e.conector_id=auth.uid() AND e.nucleo_id IS NULL
        AND e.is_test AND e.instrumento=p_instrumento FOR UPDATE;
    IF NOT FOUND OR v_status NOT IN ('rascunho','ajustes_solicitados') THEN
      RAISE EXCEPTION 'A entrevista de teste nÃ£o estÃ¡ disponÃ­vel para ediÃ§Ã£o.' USING ERRCODE='42501';
    END IF;
    v_id := p_entrevista_id;
    IF v_status='ajustes_solicitados' THEN
      v_versao := v_versao + 1;
      INSERT INTO public.respostas_entrevista_ouvir(entrevista_id,versao,versao_instrumento,identificacao,respostas,caderno_campo)
        VALUES(v_id,v_versao,p_versao_instrumento,p_identificacao,p_respostas,coalesce(p_caderno_campo,''));
      UPDATE public.entrevistas_ouvir SET status='rascunho',versao_atual=v_versao,atualizado_em=now() WHERE id=v_id;
    ELSE
      UPDATE public.respostas_entrevista_ouvir SET identificacao=p_identificacao,respostas=p_respostas,
        caderno_campo=coalesce(p_caderno_campo,''),versao_instrumento=p_versao_instrumento
        WHERE entrevista_id=v_id AND versao=v_versao AND status='rascunho';
      UPDATE public.entrevistas_ouvir SET atualizado_em=now() WHERE id=v_id;
    END IF;
  END IF;
  RETURN QUERY SELECT v_id,v_versao;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_rascunho_entrevista_ouvir_teste(uuid,text,text,jsonb,jsonb,text,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.salvar_rascunho_entrevista_ouvir_teste(uuid,text,text,jsonb,jsonb,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION private.bloquear_envio_duplo_teste_ouvir()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_forma text;
BEGIN
  IF NEW.is_test AND NEW.status = 'pendente_validacao' THEN
    SELECT r.identificacao ->> 'forma_realizacao' INTO v_forma
      FROM public.respostas_entrevista_ouvir r WHERE r.entrevista_id=NEW.id AND r.versao=NEW.versao_atual;
    IF v_forma IS DISTINCT FROM 'individual' THEN
      RAISE EXCEPTION 'A conta de teste deve enviar entrevistas individuais.' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER bloquear_envio_duplo_teste_ouvir BEFORE UPDATE ON public.entrevistas_ouvir
  FOR EACH ROW EXECUTE FUNCTION private.bloquear_envio_duplo_teste_ouvir();

-- Points produced while operating this account are discarded at the database boundary.
CREATE OR REPLACE FUNCTION private.descartar_pontos_conta_teste()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF private.is_global_test_connector(NEW.user_id) THEN RETURN NULL; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER descartar_pontos_conector_teste BEFORE INSERT ON public.pontuacoes_missoes
  FOR EACH ROW EXECUTE FUNCTION private.descartar_pontos_conta_teste();
CREATE POLICY test_scope_points_select ON public.pontuacoes_missoes AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT private.is_global_test_connector(user_id));

-- No retroactive data rewrite: existing rows are classified at read time by owner identity.
CREATE INDEX IF NOT EXISTS atividades_conectores_test_scope_idx ON public.atividades_conectores(conector_id, created_at DESC) WHERE is_test;
CREATE INDEX IF NOT EXISTS mapeamentos_ambientes_test_scope_idx ON public.mapeamentos_ambientes(conector_id, updated_at DESC) WHERE is_test;
CREATE INDEX IF NOT EXISTS mapeamentos_suportes_test_scope_idx ON public.mapeamentos_suportes(conector_id, atualizado_em DESC) WHERE is_test;
CREATE INDEX IF NOT EXISTS entrevistas_ouvir_test_scope_idx ON public.entrevistas_ouvir(conector_id, atualizado_em DESC) WHERE is_test;

CREATE OR REPLACE FUNCTION public.salvar_mapeamento_suporte(
  p_id uuid, p_chave_cadastro uuid, p_chave_operacao uuid, p_forma public.forma_realizacao_atividade,
  p_participante uuid, p_tipo public.tipo_suporte_mapeado, p_municipio text, p_ano smallint,
  p_respostas jsonb, p_versao_catalogo integer, p_evidencias uuid[], p_enviar boolean, p_versao_esperada integer
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_autor uuid := auth.uid();
  v_nucleo text := private.current_nucleo_id();
  v_responsavel jsonb;
  v_participante jsonb;
  v_registro public.mapeamentos_suportes%ROWTYPE;
  v_operacao private.suporte_operacoes%ROWTYPE;
  v_assinatura bytea;
  v_assinatura_envio bytea;
  v_id uuid;
  v_versao integer;
  v_evidencias uuid[] := coalesce(p_evidencias,'{}'::uuid[]);
BEGIN
  IF v_autor IS NULL OR (v_nucleo IS NULL AND NOT private.is_global_test_connector(v_autor)) OR NOT private.has_role(v_autor,'CONECTOR') THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Somente Conectores ativos com NÃºcleo vinculado podem cadastrar suporte.';
  END IF;
  IF p_chave_cadastro IS NULL OR p_chave_operacao IS NULL OR p_enviar IS NULL THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Os dados da operaÃ§Ã£o estÃ£o incompletos.';
  END IF;
  v_assinatura := sha256(convert_to(jsonb_build_array(p_id,p_chave_cadastro,p_forma,p_participante,p_tipo,
    p_municipio,p_ano,p_respostas,p_versao_catalogo,v_evidencias,p_enviar,p_versao_esperada)::text,'UTF8'));
  PERFORM pg_advisory_xact_lock(hashtextextended(v_autor::text || ':' || p_chave_operacao::text, 274));
  SELECT * INTO v_operacao FROM private.suporte_operacoes WHERE autor_id = v_autor AND chave = p_chave_operacao;
  IF FOUND THEN
    IF v_operacao.assinatura <> v_assinatura THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'A tentativa jÃ¡ foi usada com outros dados.';
    END IF;
    RETURN v_operacao.suporte_id;
  END IF;

  IF p_id IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(v_autor::text || ':' || p_chave_cadastro::text, 275));
    SELECT * INTO v_registro FROM public.mapeamentos_suportes WHERE conector_id = v_autor AND chave_cadastro = p_chave_cadastro FOR UPDATE;
  ELSE
    SELECT * INTO v_registro FROM public.mapeamentos_suportes WHERE id = p_id AND conector_id = v_autor FOR UPDATE;
    IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE = 'Cadastro indisponÃ­vel para este perfil.'; END IF;
  END IF;
  IF v_registro.id IS NOT NULL AND (v_registro.status NOT IN ('rascunho','ajustes_solicitados')
    OR (v_registro.status = 'ajustes_solicitados' AND NOT p_enviar)) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'Este cadastro nÃ£o pode ser salvo nesta situaÃ§Ã£o.';
  END IF;
  IF p_versao_esperada IS DISTINCT FROM coalesce(v_registro.versao_atual,0) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'O cadastro estÃ¡ em outra versÃ£o.';
  END IF;
  IF (private.is_global_test_connector(v_autor) AND p_participante IS NOT NULL) OR p_forma IS NULL OR (p_forma = 'dupla') <> (p_participante IS NOT NULL)
    OR p_participante = v_autor THEN
    RAISE EXCEPTION 'Confira a forma de realizaÃ§Ã£o e o participante.';
  END IF;
  v_responsavel := private.identificar_conector_atividade(v_autor,false);
  IF p_participante IS NOT NULL THEN
    v_participante := private.identificar_conector_atividade(p_participante,true);
  END IF;
  IF v_responsavel IS NULL OR (p_participante IS NOT NULL AND v_participante IS NULL) THEN
    RAISE EXCEPTION 'Confira se os participantes estÃ£o ativos.';
  END IF;
  IF v_registro.id IS NOT NULL AND v_registro.nucleo_id IS DISTINCT FROM v_nucleo THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'O cadastro pertence a outro NÃºcleo de origem.';
  END IF;
  IF length(btrim(p_municipio)) > 100 OR (p_ano IS NOT NULL AND p_ano NOT BETWEEN 1000 AND 9999)
    OR (p_enviar AND (nullif(btrim(p_municipio),'') IS NULL OR p_ano IS NULL OR p_tipo IS NULL)) THEN
    RAISE EXCEPTION 'Confira o municÃ­pio, o ano de referÃªncia e o tipo de suporte.';
  END IF;
  PERFORM private.validar_catalogo_suporte(p_tipo,p_respostas,p_versao_catalogo,p_enviar);
  IF p_enviar THEN
    -- SÃ³ bloqueia repetiÃ§Ãµes exatas do mesmo tipo, municÃ­pio, ano e questionÃ¡rio,
    -- inclusive quando chegam por outro Conector ou com outra chave de cadastro.
    v_assinatura_envio := sha256(convert_to(jsonb_build_array(lower(btrim(p_municipio)),p_ano,p_tipo,
      p_respostas -> 'especificas')::text,'UTF8'));
    PERFORM pg_advisory_xact_lock(hashtextextended(encode(v_assinatura_envio,'hex'), 276));
    IF EXISTS (SELECT 1 FROM public.mapeamentos_suportes WHERE assinatura_envio = v_assinatura_envio
      AND id IS DISTINCT FROM v_registro.id AND private.is_global_test_connector(conector_id) = private.is_global_test_connector(v_autor)) THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'JÃ¡ existe um cadastro com o mesmo questionÃ¡rio, municÃ­pio e ano.';
    END IF;
  END IF;
  IF coalesce(array_ndims(v_evidencias),1) <> 1 OR cardinality(v_evidencias) > 10
    OR (p_enviar AND cardinality(v_evidencias) < 1) THEN
    RAISE EXCEPTION 'Inclua de uma a dez fotos para enviar.';
  END IF;
  PERFORM 1 FROM public.evidencias_fotograficas
    WHERE id = ANY(v_evidencias) OR suporte_id = v_registro.id ORDER BY id FOR UPDATE;
  IF (SELECT count(*) FROM public.evidencias_fotograficas e
    WHERE e.id = ANY(v_evidencias) AND e.autor_id = v_autor AND e.pronta AND btrim(e.fonte) <> ''
      AND (e.suporte_id = v_registro.id OR (num_nonnulls(e.suporte_id,e.atividade_id,e.mapeamento_id) = 0
        AND e.criada_em > now() - interval '24 hours'))) <> cardinality(v_evidencias) THEN
    RAISE EXCEPTION 'Confira as fotos, as fontes e se as imagens jÃ¡ estÃ£o vinculadas a outro cadastro.';
  END IF;

  v_id := coalesce(v_registro.id,gen_random_uuid());
  v_versao := coalesce(v_registro.versao_atual,0) + 1;
  INSERT INTO public.mapeamentos_suportes (id,conector_id,nucleo_id,conector_participante_id,forma_realizacao,
    participantes_identificacao,municipio,ano_referencia,tipo,status,versao_atual,chave_cadastro,assinatura_envio,evidencias_ids,enviado_em)
  VALUES (v_id,v_autor,v_nucleo,p_participante,p_forma,jsonb_build_object('responsavel',v_responsavel,'participante',v_participante),
    nullif(btrim(p_municipio),''),p_ano,p_tipo,CASE WHEN p_enviar THEN 'em_validacao' ELSE 'rascunho' END,
    v_versao,p_chave_cadastro,v_assinatura_envio,v_evidencias,CASE WHEN p_enviar THEN now() ELSE NULL END)
  ON CONFLICT (id) DO UPDATE SET conector_participante_id = EXCLUDED.conector_participante_id,
    forma_realizacao = EXCLUDED.forma_realizacao, participantes_identificacao = EXCLUDED.participantes_identificacao,
    municipio = EXCLUDED.municipio, ano_referencia = EXCLUDED.ano_referencia, tipo = EXCLUDED.tipo,
    status = EXCLUDED.status, versao_atual = EXCLUDED.versao_atual,
    assinatura_envio = EXCLUDED.assinatura_envio, evidencias_ids = EXCLUDED.evidencias_ids,
    enviado_em = EXCLUDED.enviado_em, atualizado_em = now();

  INSERT INTO public.respostas_mapeamento_suporte(suporte_id,versao,versao_catalogo,respostas)
  VALUES (v_id,v_versao,p_versao_catalogo,p_respostas);
  UPDATE public.evidencias_fotograficas SET suporte_id = NULL WHERE suporte_id = v_id AND NOT (id = ANY(v_evidencias));
  UPDATE public.evidencias_fotograficas SET suporte_id = v_id WHERE id = ANY(v_evidencias) AND suporte_id IS DISTINCT FROM v_id;
  INSERT INTO private.suporte_operacoes(autor_id,chave,suporte_id,assinatura) VALUES (v_autor,p_chave_operacao,v_id,v_assinatura);
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_mapeamento_suporte(uuid,uuid,uuid,public.forma_realizacao_atividade,uuid,public.tipo_suporte_mapeado,text,smallint,jsonb,integer,uuid[],boolean,integer)
  FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_suporte(uuid,uuid,uuid,public.forma_realizacao_atividade,uuid,public.tipo_suporte_mapeado,text,smallint,jsonb,integer,uuid[],boolean,integer)
  TO authenticated;


CREATE OR REPLACE FUNCTION public.reservar_evidencia_fotografica(p_autor uuid, p_fonte text, p_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_existente public.evidencias_fotograficas%ROWTYPE;
  v_fonte text := btrim(coalesce(p_fonte, ''));
BEGIN
  IF p_autor IS NULL OR NOT private.has_role(p_autor, 'CONECTOR')
     OR (NOT private.is_global_test_connector(p_autor) AND NOT EXISTS (
       SELECT 1 FROM public.perfis WHERE user_id = p_autor AND ativo AND nucleo_id IS NOT NULL
     )) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Perfil sem permissÃ£o para enviar evidÃªncias.';
  END IF;
  IF p_id IS NULL THEN RAISE SQLSTATE 'PT400' USING MESSAGE = 'Chave da foto obrigatÃ³ria.'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_autor::text, 271));
  SELECT * INTO v_existente FROM public.evidencias_fotograficas WHERE id = p_id;
  IF FOUND THEN
    IF v_existente.autor_id <> p_autor OR v_existente.fonte <> v_fonte THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'Chave da foto indisponÃ­vel.';
    END IF;
    IF v_existente.atividade_id IS NULL AND v_existente.mapeamento_id IS NULL AND v_existente.suporte_id IS NULL
       AND v_existente.criada_em <= now() - interval '24 hours' THEN
      RAISE SQLSTATE 'PT410' USING MESSAGE = 'Reserva da foto expirada.';
    END IF;
    RETURN p_id;
  END IF;
  IF (SELECT count(*) FROM public.evidencias_fotograficas
      WHERE autor_id = p_autor AND criada_em > now() - interval '1 hour') >= 60
     OR (SELECT count(*) FROM public.evidencias_fotograficas WHERE autor_id = p_autor
      AND atividade_id IS NULL AND mapeamento_id IS NULL AND suporte_id IS NULL AND criada_em > now() - interval '24 hours') >= 30 THEN
    RAISE SQLSTATE 'PT429' USING MESSAGE = 'Limite temporÃ¡rio de uploads atingido.';
  END IF;
  INSERT INTO public.evidencias_fotograficas (id, autor_id, fonte)
  VALUES (p_id, p_autor, v_fonte);
  RETURN p_id;
EXCEPTION WHEN unique_violation THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE = 'Chave da foto indisponÃ­vel.';
END;
$$;
REVOKE ALL ON FUNCTION public.reservar_evidencia_fotografica(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_evidencia_fotografica(uuid,text,uuid) TO service_role;

ALTER TABLE public.mapeamentos_suportes DROP CONSTRAINT IF EXISTS mapeamentos_suportes_assinatura_envio_key;
-- The RPC enforces duplicate signatures under an advisory lock, separately by test scope.
-- A global UNIQUE constraint would make legacy test rows collide with official submissions.
CREATE INDEX IF NOT EXISTS suportes_assinatura_envio_oficial_idx ON public.mapeamentos_suportes(assinatura_envio) WHERE assinatura_envio IS NOT NULL AND NOT is_test;
CREATE INDEX IF NOT EXISTS suportes_assinatura_envio_teste_idx ON public.mapeamentos_suportes(conector_id, assinatura_envio) WHERE assinatura_envio IS NOT NULL AND is_test;

COMMIT;
