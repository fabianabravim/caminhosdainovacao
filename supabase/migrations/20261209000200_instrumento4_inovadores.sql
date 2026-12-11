BEGIN;

-- Habilita o Instrumento 4 nas RPCs OUVIR já existentes. A estrutura é
-- compatível com entrevistas_ouvir e respostas_entrevista_ouvir (JSONB).
-- Não altera tabelas, políticas, permissões, dados ou fluxo de avaliação.

CREATE OR REPLACE FUNCTION public.salvar_rascunho_entrevista_ouvir(
  p_entrevista_id uuid, p_instrumento text, p_nucleo_id text,
  p_identificacao jsonb, p_respostas jsonb, p_caderno_campo text,
  p_versao_instrumento text
) RETURNS TABLE(entrevista_id uuid, versao integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $$
DECLARE v_id uuid; v_versao integer; v_status public.status_entrevista_ouvir;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.perfis p JOIN public.user_roles r ON r.user_id = p.user_id
    WHERE p.user_id = auth.uid() AND p.ativo AND p.nucleo_id = p_nucleo_id AND r.role = 'CONECTOR'
  ) THEN RAISE EXCEPTION 'Somente Conectores ativos do Núcleo informado podem salvar entrevistas OUVIR.' USING ERRCODE = '42501'; END IF;
  IF p_instrumento NOT IN ('gestores_publicos', 'setor_produtivo', 'instituicoes_pesquisa_inovacao', 'inovadores') THEN
    RAISE EXCEPTION 'Este instrumento ainda não está disponível para preenchimento.';
  END IF;
  IF jsonb_typeof(p_identificacao) <> 'object' OR jsonb_typeof(p_respostas) <> 'object' THEN RAISE EXCEPTION 'Confira os dados da entrevista.'; END IF;
  IF char_length(coalesce(p_caderno_campo, '')) > 20000 OR EXISTS (
    SELECT 1 FROM jsonb_each_text(p_respostas) item WHERE char_length(item.value) > 12000
  ) THEN RAISE EXCEPTION 'Um dos campos ultrapassou o limite permitido.'; END IF;
  IF p_entrevista_id IS NULL THEN
    INSERT INTO public.entrevistas_ouvir (conector_id, nucleo_id, instrumento)
    VALUES (auth.uid(), p_nucleo_id, p_instrumento) RETURNING id INTO v_id;
    v_versao := 1;
    INSERT INTO public.respostas_entrevista_ouvir (entrevista_id, versao, versao_instrumento, identificacao, respostas, caderno_campo)
    VALUES (v_id, v_versao, p_versao_instrumento, p_identificacao, p_respostas, coalesce(p_caderno_campo, ''));
  ELSE
    SELECT e.status, e.versao_atual INTO v_status, v_versao
    FROM public.entrevistas_ouvir e
    WHERE e.id = p_entrevista_id AND e.conector_id = auth.uid() AND e.nucleo_id = p_nucleo_id AND e.instrumento = p_instrumento
    FOR UPDATE;
    IF NOT FOUND OR v_status NOT IN ('rascunho', 'ajustes_solicitados') THEN RAISE EXCEPTION 'A entrevista não está disponível para edição.' USING ERRCODE = '42501'; END IF;
    v_id := p_entrevista_id;
    IF v_status = 'ajustes_solicitados' THEN
      v_versao := v_versao + 1;
      INSERT INTO public.respostas_entrevista_ouvir (entrevista_id, versao, versao_instrumento, identificacao, respostas, caderno_campo)
      VALUES (v_id, v_versao, p_versao_instrumento, p_identificacao, p_respostas, coalesce(p_caderno_campo, ''));
      UPDATE public.entrevistas_ouvir SET status = 'rascunho', versao_atual = v_versao, atualizado_em = now() WHERE id = v_id;
    ELSE
      UPDATE public.respostas_entrevista_ouvir
      SET identificacao = p_identificacao, respostas = p_respostas, caderno_campo = coalesce(p_caderno_campo, ''), versao_instrumento = p_versao_instrumento
      WHERE entrevista_id = v_id AND versao = v_versao AND status = 'rascunho';
      UPDATE public.entrevistas_ouvir SET atualizado_em = now() WHERE id = v_id;
    END IF;
  END IF;
  RETURN QUERY SELECT v_id, v_versao;
END;
$$;

CREATE OR REPLACE FUNCTION public.enviar_entrevista_ouvir(p_entrevista_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $$
DECLARE v_respostas jsonb; v_identificacao jsonb; v_versao integer; v_instrumento text;
  v_obrigatorias text[];
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.perfis p JOIN public.user_roles r ON r.user_id = p.user_id
    WHERE p.user_id = auth.uid() AND p.ativo AND r.role = 'CONECTOR'
  ) THEN RAISE EXCEPTION 'Somente Conectores ativos podem enviar entrevistas.' USING ERRCODE = '42501'; END IF;
  SELECT r.respostas, r.identificacao, r.versao, e.instrumento INTO v_respostas, v_identificacao, v_versao, v_instrumento
  FROM public.entrevistas_ouvir e JOIN public.respostas_entrevista_ouvir r ON r.entrevista_id = e.id AND r.versao = e.versao_atual
  WHERE e.id = p_entrevista_id AND e.conector_id = auth.uid() AND e.status = 'rascunho' AND r.status = 'rascunho'
  FOR UPDATE OF e, r;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rascunho da entrevista não encontrado.' USING ERRCODE = '42501'; END IF;
  IF v_instrumento = 'gestores_publicos' THEN
    v_obrigatorias := ARRAY['q1_percepcao_inovacao','q2_institucional','q3_politica_lei','q4_parcerias','q5_1_incentivador','q5_2_pessoas_estrategicas','q5_3_sensibilizacao','q6_cultura_inovacao','q7_articulacao_educacao','q8_setores_potencial','q9_desafios','q10_potencial_inexplorado','q11_articulacao_regional','q12_indicacao_inovadores'];
  ELSIF v_instrumento = 'setor_produtivo' THEN
    v_obrigatorias := ARRAY['sp_q1_percepcao_inovacao','sp_q2_servicos_entidade','sp_q3_programas_fomento','sp_q4_obstaculos','sp_q5_infraestrutura','sp_q6_inovacoes_setor','sp_q7_potencialidades','sp_q8_lacunas','sp_q9_potencial_inexplorado','sp_q10_indicacoes'];
  ELSIF v_instrumento = 'instituicoes_pesquisa_inovacao' THEN
    v_obrigatorias := ARRAY['ip_q1_percepcao_inovacao','ip_q2_estruturas_inovacao','ip_q3_grupos_parcerias','ip_q4_experiencias_inovacao','ip_q5_patentes_transferencia','ip_q6_articulacao','ip_q7_vocacoes_territoriais','ip_q8_lacunas_inovacao','ip_q9_potencial_inexplorado','ip_q10_indicacoes'];
  ELSIF v_instrumento = 'inovadores' THEN
    v_obrigatorias := ARRAY['in_q1_historia','in_q2_conceito_inovacao','in_q3_novidade','in_q4_financiamento','in_q6_apoio_instituicoes','in_q7_impacto','in_q8_maturidade','in_q9_conexoes','in_q10_vocacao','in_q11_lacunas','in_q12_oportunidades'];
  ELSE
    RAISE EXCEPTION 'Este instrumento ainda não está disponível para preenchimento.';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_obrigatorias) q WHERE nullif(btrim(v_respostas ->> q), '') IS NULL) THEN
    RAISE EXCEPTION 'Responda todas as perguntas obrigatórias do instrumento antes do envio.';
  END IF;
  IF v_instrumento = 'gestores_publicos' AND (
    nullif(btrim(v_identificacao ->> 'municipio'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'entrevistado'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'cargo_funcao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'secretaria_orgao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'data_entrevista'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'formacao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'tempo_cargo'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'duracao_minutos'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'forma_aplicacao'), '') IS NULL
    OR coalesce(v_identificacao ->> 'consentimento_verbal', '') <> 'sim'
    OR coalesce(v_identificacao ->> 'forma_realizacao', '') NOT IN ('individual', 'dupla')
    OR coalesce(v_identificacao ->> 'pre_entrevista', '') NOT IN ('sim', 'nao')
    OR coalesce(v_identificacao ->> 'complementacao_posterior', '') NOT IN ('sim', 'nao')
    OR (v_identificacao ->> 'forma_aplicacao') NOT IN ('presencial', 'telefone', 'videochamada')
    OR coalesce(v_identificacao ->> 'duracao_minutos', '') !~ '^[1-9][0-9]*$'
  ) THEN RAISE EXCEPTION 'Preencha os dados obrigatórios de identificação da entrevista.'; END IF;
  IF v_instrumento = 'setor_produtivo' AND (
    nullif(btrim(v_identificacao ->> 'entidade_nome'), '') IS NULL
    OR coalesce(v_identificacao ->> 'entidade_tipo', '') NOT IN ('Associação comercial/industrial', 'Cooperativa', 'Sindicato patronal', 'Outra')
    OR nullif(btrim(v_identificacao ->> 'municipio_sede'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'municipios_abrangencia'), '') IS NULL
    OR coalesce(v_identificacao ->> 'associados_aproximado', '') !~ '^[0-9]+$'
    OR nullif(btrim(v_identificacao ->> 'setor_predominante'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'entrevistado'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'cargo_funcao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'gps'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'formacao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'tempo_cargo'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'data_entrevista'), '') IS NULL
    OR coalesce(v_identificacao ->> 'duracao_minutos', '') !~ '^[1-9][0-9]*$'
    OR nullif(btrim(v_identificacao ->> 'forma_aplicacao'), '') IS NULL
  ) THEN RAISE EXCEPTION 'Preencha os dados obrigatórios de identificação da entrevista.'; END IF;
  IF v_instrumento = 'instituicoes_pesquisa_inovacao' AND (
    nullif(btrim(v_identificacao ->> 'instituicao_nome'), '') IS NULL
    OR coalesce(v_identificacao ->> 'instituicao_tipo', '') NOT IN ('Ifes', 'Ufes', 'CEET', 'Incaper', 'Senar', 'hub/incubadora', 'NIT', 'Outra')
    OR nullif(btrim(v_identificacao ->> 'municipio'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'municipios_abrangencia'), '') IS NULL
    OR (nullif(btrim(v_identificacao ->> 'cursos_cti_aproximado'), '') IS NOT NULL AND (v_identificacao ->> 'cursos_cti_aproximado') !~ '^[0-9]+$')
    OR nullif(btrim(v_identificacao ->> 'entrevistado'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'cargo_funcao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'formacao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'tempo_cargo'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'data_entrevista'), '') IS NULL
    OR coalesce(v_identificacao ->> 'duracao_minutos', '') !~ '^[1-9][0-9]*$'
    OR coalesce(v_identificacao ->> 'forma_realizacao', '') NOT IN ('individual', 'dupla')
    OR nullif(btrim(v_identificacao ->> 'forma_aplicacao'), '') IS NULL
  ) THEN RAISE EXCEPTION 'Preencha os dados obrigatórios de identificação da entrevista.'; END IF;
  IF v_instrumento = 'inovadores' AND (
    nullif(btrim(v_identificacao ->> 'municipio'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'iniciativa_nome'), '') IS NULL
    OR coalesce(v_identificacao ->> 'ano_inicio', '') !~ '^[0-9]{4}$'
    OR nullif(btrim(v_identificacao ->> 'entrevistado'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'contato_entrevistado'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'cargo_funcao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'formacao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'data_entrevista'), '') IS NULL
    OR coalesce(v_identificacao ->> 'duracao_minutos', '') !~ '^[1-9][0-9]*$'
    OR coalesce(v_identificacao ->> 'forma_realizacao', '') NOT IN ('individual', 'dupla')
    OR nullif(btrim(v_identificacao ->> 'forma_aplicacao'), '') IS NULL
  ) THEN RAISE EXCEPTION 'Preencha os dados obrigatórios de identificação da entrevista.'; END IF;
  IF coalesce(v_identificacao ->> 'consentimento_verbal', '') <> 'sim'
    OR coalesce(v_identificacao ->> 'pre_entrevista', '') NOT IN ('sim', 'nao')
    OR coalesce(v_identificacao ->> 'complementacao_posterior', '') NOT IN ('sim', 'nao')
    OR (v_identificacao ->> 'forma_aplicacao') NOT IN ('presencial', 'telefone', 'videochamada') THEN
    RAISE EXCEPTION 'Registre o consentimento verbal, a pré-entrevista, a complementação e a forma de aplicação.';
  END IF;
  IF v_instrumento IN ('instituicoes_pesquisa_inovacao', 'inovadores') AND (
    coalesce(v_identificacao ->> 'consentimento_gravacao', '') NOT IN ('sim', 'nao')
    OR coalesce(v_identificacao ->> 'consentimento_fotografia', '') NOT IN ('sim', 'nao')
  ) THEN RAISE EXCEPTION 'Registre as respostas sobre autorização para gravação e registro fotográfico.'; END IF;
  IF v_identificacao ->> 'termo_consentimento_path' <> (auth.uid()::text || '/' || p_entrevista_id::text || '/termo-consentimento.pdf')
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'ouvir-documentos'
        AND o.name = v_identificacao ->> 'termo_consentimento_path'
    ) THEN RAISE EXCEPTION 'Anexe o termo de consentimento em PDF antes de enviar.'; END IF;
  IF v_identificacao ->> 'complementacao_posterior' = 'sim' AND (
    nullif(btrim(v_identificacao ->> 'detalhes_complementacao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'data_complementacao'), '') IS NULL
    OR nullif(btrim(v_identificacao ->> 'meio_complementacao'), '') IS NULL
  ) THEN RAISE EXCEPTION 'Registre o conteúdo, a data e o meio da complementação posterior.'; END IF;
  UPDATE public.respostas_entrevista_ouvir SET status = 'pendente_validacao', enviado_em = now()
  WHERE entrevista_id = p_entrevista_id AND versao = v_versao;
  UPDATE public.entrevistas_ouvir SET status = 'pendente_validacao', atualizado_em = now() WHERE id = p_entrevista_id;
END;
$$;

COMMIT;
