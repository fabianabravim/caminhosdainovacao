BEGIN;

CREATE TYPE public.status_entrevista_ouvir AS ENUM (
  'rascunho', 'pendente_validacao', 'ajustes_solicitados', 'aprovada'
);
CREATE TYPE public.decisao_entrevista_ouvir AS ENUM ('aprovada', 'ajustes_solicitados');

CREATE TABLE public.entrevistas_ouvir (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conector_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  nucleo_id text NOT NULL REFERENCES public.nucleos_territoriais(id),
  instrumento text NOT NULL CHECK (instrumento IN (
    'gestores_publicos', 'setor_produtivo',
    'instituicoes_pesquisa_inovacao', 'inovadores'
  )),
  status public.status_entrevista_ouvir NOT NULL DEFAULT 'rascunho',
  versao_atual integer NOT NULL DEFAULT 1 CHECK (versao_atual > 0),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.respostas_entrevista_ouvir (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entrevista_id uuid NOT NULL REFERENCES public.entrevistas_ouvir(id) ON DELETE RESTRICT,
  versao integer NOT NULL CHECK (versao > 0),
  versao_instrumento text NOT NULL,
  identificacao jsonb NOT NULL CHECK (jsonb_typeof(identificacao) = 'object'),
  respostas jsonb NOT NULL CHECK (jsonb_typeof(respostas) = 'object'),
  caderno_campo text NOT NULL DEFAULT '',
  status public.status_entrevista_ouvir NOT NULL DEFAULT 'rascunho',
  enviado_em timestamptz,
  criado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entrevista_id, versao)
);

CREATE TABLE public.avaliacoes_entrevista_ouvir (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entrevista_id uuid NOT NULL REFERENCES public.entrevistas_ouvir(id) ON DELETE RESTRICT,
  resposta_id uuid NOT NULL UNIQUE REFERENCES public.respostas_entrevista_ouvir(id) ON DELETE RESTRICT,
  avaliador_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  avaliador_nome text NOT NULL,
  decisao public.decisao_entrevista_ouvir NOT NULL,
  justificativa text NOT NULL DEFAULT '',
  avaliado_em timestamptz NOT NULL DEFAULT now(),
  CHECK (decisao <> 'ajustes_solicitados' OR length(btrim(justificativa)) > 0)
);

CREATE INDEX entrevistas_ouvir_conector_idx ON public.entrevistas_ouvir (conector_id, atualizado_em DESC);
CREATE INDEX entrevistas_ouvir_nucleo_status_idx ON public.entrevistas_ouvir (nucleo_id, status, criado_em DESC);
CREATE INDEX respostas_entrevista_ouvir_historico_idx ON public.respostas_entrevista_ouvir (entrevista_id, versao DESC);
CREATE INDEX avaliacoes_entrevista_ouvir_historico_idx ON public.avaliacoes_entrevista_ouvir (entrevista_id, avaliado_em DESC);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ouvir-documentos', 'ouvir-documentos', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.entrevistas_ouvir ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.respostas_entrevista_ouvir ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avaliacoes_entrevista_ouvir ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.entrevistas_ouvir, public.respostas_entrevista_ouvir, public.avaliacoes_entrevista_ouvir FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.entrevistas_ouvir, public.respostas_entrevista_ouvir, public.avaliacoes_entrevista_ouvir TO authenticated;
GRANT ALL ON public.entrevistas_ouvir, public.respostas_entrevista_ouvir, public.avaliacoes_entrevista_ouvir TO service_role;

CREATE FUNCTION private.pode_acessar_entrevista_ouvir(p_dono uuid, p_nucleo text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, private AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.perfis p
    WHERE p.user_id = auth.uid() AND p.ativo
      AND (
        (p.user_id = p_dono AND p.nucleo_id = p_nucleo AND private.has_role(auth.uid(), 'CONECTOR'))
        OR (private.has_role(auth.uid(), 'COORDENACAO') AND (p.nucleo_id IS NULL OR p.nucleo_id = p_nucleo))
        OR private.has_role(auth.uid(), 'ADMINISTRADOR')
      )
  );
$$;
REVOKE ALL ON FUNCTION private.pode_acessar_entrevista_ouvir(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.pode_acessar_entrevista_ouvir(uuid, text) TO authenticated;

CREATE POLICY "Consultar entrevistas OUVIR autorizadas"
ON public.entrevistas_ouvir FOR SELECT TO authenticated
USING (private.pode_acessar_entrevista_ouvir(conector_id, nucleo_id));
CREATE POLICY "Consultar respostas OUVIR autorizadas"
ON public.respostas_entrevista_ouvir FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.entrevistas_ouvir e
  WHERE e.id = entrevista_id AND private.pode_acessar_entrevista_ouvir(e.conector_id, e.nucleo_id)
));
CREATE POLICY "Consultar avaliações OUVIR autorizadas"
ON public.avaliacoes_entrevista_ouvir FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.entrevistas_ouvir e
  WHERE e.id = entrevista_id AND private.pode_acessar_entrevista_ouvir(e.conector_id, e.nucleo_id)
));
CREATE POLICY "Consultar termos OUVIR autorizados"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'ouvir-documentos' AND EXISTS (
    SELECT 1 FROM public.entrevistas_ouvir e
    WHERE (storage.foldername(name))[1] = e.conector_id::text
      AND (storage.foldername(name))[2] = e.id::text
      AND private.pode_acessar_entrevista_ouvir(e.conector_id, e.nucleo_id)
  )
);
CREATE POLICY "Conectores enviam termo da própria entrevista OUVIR"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'ouvir-documentos' AND (storage.foldername(name))[1] = auth.uid()::text
  AND (storage.filename(name) = 'termo-consentimento.pdf')
  AND EXISTS (
    SELECT 1 FROM public.entrevistas_ouvir e
    WHERE (storage.foldername(name))[2] = e.id::text AND e.conector_id = auth.uid()
      AND e.status IN ('rascunho', 'ajustes_solicitados')
  )
);
CREATE POLICY "Conectores atualizam termo da própria entrevista OUVIR"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'ouvir-documentos' AND (storage.foldername(name))[1] = auth.uid()::text
  AND EXISTS (
    SELECT 1 FROM public.entrevistas_ouvir e
    WHERE (storage.foldername(name))[2] = e.id::text AND e.conector_id = auth.uid()
      AND e.status IN ('rascunho', 'ajustes_solicitados')
  )
)
WITH CHECK (
  bucket_id = 'ouvir-documentos' AND (storage.foldername(name))[1] = auth.uid()::text
  AND storage.filename(name) = 'termo-consentimento.pdf'
  AND EXISTS (
    SELECT 1 FROM public.entrevistas_ouvir e
    WHERE (storage.foldername(name))[2] = e.id::text AND e.conector_id = auth.uid()
      AND e.status IN ('rascunho', 'ajustes_solicitados')
  )
);

CREATE FUNCTION public.salvar_rascunho_entrevista_ouvir(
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
  IF p_instrumento NOT IN ('gestores_publicos', 'setor_produtivo') THEN RAISE EXCEPTION 'Este instrumento ainda não está disponível para preenchimento.'; END IF;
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

CREATE FUNCTION public.enviar_entrevista_ouvir(p_entrevista_id uuid)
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
  ELSE
    RAISE EXCEPTION 'Este instrumento ainda não está disponível para preenchimento.';
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_obrigatorias) q WHERE nullif(btrim(v_respostas ->> q), '') IS NULL) THEN
    RAISE EXCEPTION 'Responda todas as perguntas obrigatórias do instrumento antes do envio.';
  END IF;
  IF v_instrumento = 'gestores_publicos' AND (nullif(btrim(v_identificacao ->> 'municipio'), '') IS NULL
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
    OR coalesce(v_identificacao ->> 'duracao_minutos', '') !~ '^[1-9][0-9]*$') THEN
    RAISE EXCEPTION 'Preencha os dados obrigatórios de identificação da entrevista.';
  END IF;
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
  IF coalesce(v_identificacao ->> 'consentimento_verbal', '') <> 'sim'
    OR coalesce(v_identificacao ->> 'pre_entrevista', '') NOT IN ('sim', 'nao')
    OR coalesce(v_identificacao ->> 'complementacao_posterior', '') NOT IN ('sim', 'nao')
    OR (v_identificacao ->> 'forma_aplicacao') NOT IN ('presencial', 'telefone', 'videochamada') THEN
    RAISE EXCEPTION 'Registre o consentimento verbal, a pré-entrevista, a complementação e a forma de aplicação.';
  END IF;
  IF v_identificacao ->> 'termo_consentimento_path' <> (auth.uid()::text || '/' || p_entrevista_id::text || '/termo-consentimento.pdf')
    OR NOT EXISTS (
      SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'ouvir-documentos'
        AND o.name = v_identificacao ->> 'termo_consentimento_path'
    ) THEN RAISE EXCEPTION 'Anexe o termo de consentimento em PDF antes do envio.'; END IF;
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

CREATE FUNCTION public.avaliar_entrevista_ouvir(p_entrevista_id uuid, p_decisao public.decisao_entrevista_ouvir, p_justificativa text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $$
DECLARE v_resposta_id uuid; v_conector uuid; v_nucleo text; v_avaliador_nome text;
BEGIN
  SELECT r.id, e.conector_id, e.nucleo_id INTO v_resposta_id, v_conector, v_nucleo
  FROM public.entrevistas_ouvir e JOIN public.respostas_entrevista_ouvir r ON r.entrevista_id = e.id AND r.versao = e.versao_atual
  WHERE e.id = p_entrevista_id AND e.status = 'pendente_validacao' AND r.status = 'pendente_validacao'
  FOR UPDATE OF e, r;
  IF NOT FOUND THEN RAISE EXCEPTION 'A entrevista não está pendente de validação.'; END IF;
  IF auth.uid() = v_conector THEN RAISE EXCEPTION 'Não é permitido validar a própria entrevista.' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.perfis p JOIN public.user_roles r ON r.user_id = p.user_id
    WHERE p.user_id = auth.uid() AND p.ativo AND r.role IN ('COORDENACAO', 'ADMINISTRADOR')
      AND (r.role = 'ADMINISTRADOR' OR p.nucleo_id IS NULL OR p.nucleo_id = v_nucleo)
  ) THEN RAISE EXCEPTION 'Acesso restrito à Coordenação responsável ou Administração.' USING ERRCODE = '42501'; END IF;
  SELECT nome INTO v_avaliador_nome FROM public.perfis WHERE user_id = auth.uid();
  IF p_decisao = 'ajustes_solicitados' AND nullif(btrim(p_justificativa), '') IS NULL THEN RAISE EXCEPTION 'Informe a justificativa dos ajustes solicitados.'; END IF;
  INSERT INTO public.avaliacoes_entrevista_ouvir (entrevista_id, resposta_id, avaliador_id, avaliador_nome, decisao, justificativa)
  VALUES (p_entrevista_id, v_resposta_id, auth.uid(), coalesce(v_avaliador_nome, 'Coordenação'), p_decisao, coalesce(p_justificativa, ''));
  UPDATE public.respostas_entrevista_ouvir SET status = CASE WHEN p_decisao = 'aprovada' THEN 'aprovada'::public.status_entrevista_ouvir ELSE 'ajustes_solicitados'::public.status_entrevista_ouvir END WHERE id = v_resposta_id;
  UPDATE public.entrevistas_ouvir SET status = CASE WHEN p_decisao = 'aprovada' THEN 'aprovada'::public.status_entrevista_ouvir ELSE 'ajustes_solicitados'::public.status_entrevista_ouvir END, atualizado_em = now() WHERE id = p_entrevista_id;
  IF p_decisao = 'aprovada' THEN
    INSERT INTO public.pontuacoes_missoes
      (user_id, nucleo_id, missao_id, referencia_tipo, referencia_id, pontos)
    VALUES (
      v_conector, v_nucleo, 'exp-escuta', 'entrevista_ouvir', p_entrevista_id, 100
    )
    ON CONFLICT (missao_id, referencia_tipo, referencia_id) DO NOTHING;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.salvar_rascunho_entrevista_ouvir(uuid, text, text, jsonb, jsonb, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.enviar_entrevista_ouvir(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.avaliar_entrevista_ouvir(uuid, public.decisao_entrevista_ouvir, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_rascunho_entrevista_ouvir(uuid, text, text, jsonb, jsonb, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enviar_entrevista_ouvir(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.avaliar_entrevista_ouvir(uuid, public.decisao_entrevista_ouvir, text) TO authenticated;

COMMIT;
