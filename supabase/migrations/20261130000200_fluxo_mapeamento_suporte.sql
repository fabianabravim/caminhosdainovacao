BEGIN;

CREATE FUNCTION public.salvar_mapeamento_suporte(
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
  IF v_autor IS NULL OR v_nucleo IS NULL OR NOT private.has_role(v_autor,'CONECTOR') THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Somente Conectores ativos com Núcleo vinculado podem cadastrar suporte.';
  END IF;
  IF p_chave_cadastro IS NULL OR p_chave_operacao IS NULL OR p_enviar IS NULL THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Os dados da operação estão incompletos.';
  END IF;
  v_assinatura := sha256(convert_to(jsonb_build_array(p_id,p_chave_cadastro,p_forma,p_participante,p_tipo,
    p_municipio,p_ano,p_respostas,p_versao_catalogo,v_evidencias,p_enviar,p_versao_esperada)::text,'UTF8'));
  PERFORM pg_advisory_xact_lock(hashtextextended(v_autor::text || ':' || p_chave_operacao::text, 274));
  SELECT * INTO v_operacao FROM private.suporte_operacoes WHERE autor_id = v_autor AND chave = p_chave_operacao;
  IF FOUND THEN
    IF v_operacao.assinatura <> v_assinatura THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'A tentativa já foi usada com outros dados.';
    END IF;
    RETURN v_operacao.suporte_id;
  END IF;

  IF p_id IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(v_autor::text || ':' || p_chave_cadastro::text, 275));
    SELECT * INTO v_registro FROM public.mapeamentos_suportes WHERE conector_id = v_autor AND chave_cadastro = p_chave_cadastro FOR UPDATE;
  ELSE
    SELECT * INTO v_registro FROM public.mapeamentos_suportes WHERE id = p_id AND conector_id = v_autor FOR UPDATE;
    IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE = 'Cadastro indisponível para este perfil.'; END IF;
  END IF;
  IF v_registro.id IS NOT NULL AND (v_registro.status NOT IN ('rascunho','ajustes_solicitados')
    OR (v_registro.status = 'ajustes_solicitados' AND NOT p_enviar)) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'Este cadastro não pode ser salvo nesta situação.';
  END IF;
  IF p_versao_esperada IS DISTINCT FROM coalesce(v_registro.versao_atual,0) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'O cadastro está em outra versão.';
  END IF;
  IF p_forma IS NULL OR (p_forma = 'dupla') <> (p_participante IS NOT NULL)
    OR p_participante = v_autor THEN
    RAISE EXCEPTION 'Confira a forma de realização e o participante.';
  END IF;
  v_responsavel := private.identificar_conector_atividade(v_autor,false);
  IF p_participante IS NOT NULL THEN
    v_participante := private.identificar_conector_atividade(p_participante,true);
  END IF;
  IF v_responsavel IS NULL OR (p_participante IS NOT NULL AND v_participante IS NULL) THEN
    RAISE EXCEPTION 'Confira se os participantes estão ativos.';
  END IF;
  IF v_registro.id IS NOT NULL AND v_registro.nucleo_id <> v_nucleo THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'O cadastro pertence a outro Núcleo de origem.';
  END IF;
  IF length(btrim(p_municipio)) > 100 OR (p_ano IS NOT NULL AND p_ano NOT BETWEEN 1000 AND 9999)
    OR (p_enviar AND (nullif(btrim(p_municipio),'') IS NULL OR p_ano IS NULL OR p_tipo IS NULL)) THEN
    RAISE EXCEPTION 'Confira o município, o ano de referência e o tipo de suporte.';
  END IF;
  PERFORM private.validar_catalogo_suporte(p_tipo,p_respostas,p_versao_catalogo,p_enviar);
  IF p_enviar THEN
    -- Só bloqueia repetições exatas do mesmo tipo, município, ano e questionário,
    -- inclusive quando chegam por outro Conector ou com outra chave de cadastro.
    v_assinatura_envio := sha256(convert_to(jsonb_build_array(lower(btrim(p_municipio)),p_ano,p_tipo,
      p_respostas -> 'especificas')::text,'UTF8'));
    PERFORM pg_advisory_xact_lock(hashtextextended(encode(v_assinatura_envio,'hex'), 276));
    IF EXISTS (SELECT 1 FROM public.mapeamentos_suportes WHERE assinatura_envio = v_assinatura_envio
      AND id IS DISTINCT FROM v_registro.id) THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'Já existe um cadastro com o mesmo questionário, município e ano.';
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
    RAISE EXCEPTION 'Confira as fotos, as fontes e se as imagens já estão vinculadas a outro cadastro.';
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

CREATE FUNCTION public.revisar_mapeamento_suporte(p_id uuid,p_versao integer,p_aprovar boolean,p_comentario text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_revisor uuid := auth.uid(); v_suporte public.mapeamentos_suportes%ROWTYPE;
  v_comentario text := btrim(coalesce(p_comentario,'')); v_decisao text;
  v_anterior public.revisoes_mapeamento_suporte%ROWTYPE;
BEGIN
  IF v_revisor IS NULL OR NOT private.has_role(v_revisor,'COORDENACAO')
    OR NOT EXISTS (SELECT 1 FROM public.perfis WHERE user_id = v_revisor AND ativo) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Somente a Coordenação ativa pode revisar este cadastro.';
  END IF;
  IF p_aprovar IS NULL OR length(v_comentario) > 2000 OR (NOT p_aprovar AND v_comentario = '') THEN
    RAISE EXCEPTION 'Informe o comentário ao solicitar ajustes, com até 2.000 caracteres.';
  END IF;
  v_decisao := CASE WHEN p_aprovar THEN 'aprovado' ELSE 'ajustes_solicitados' END;
  SELECT * INTO v_suporte FROM public.mapeamentos_suportes WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR v_revisor IN (v_suporte.conector_id,v_suporte.conector_participante_id) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Cadastro indisponível para este revisor.';
  END IF;
  SELECT * INTO v_anterior FROM public.revisoes_mapeamento_suporte WHERE suporte_id = p_id AND versao = p_versao;
  IF FOUND AND v_anterior.revisor_id = v_revisor AND v_anterior.decisao = v_decisao AND v_anterior.comentario = v_comentario THEN RETURN; END IF;
  IF p_versao IS DISTINCT FROM v_suporte.versao_atual OR v_suporte.status <> 'em_validacao' THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'O cadastro já foi revisado ou está em outra versão.';
  END IF;
  INSERT INTO public.revisoes_mapeamento_suporte(suporte_id,versao,revisor_id,decisao,comentario)
    VALUES (p_id,p_versao,v_revisor,v_decisao,v_comentario);
  UPDATE public.mapeamentos_suportes SET status = v_decisao, atualizado_em = now() WHERE id = p_id;
  IF p_aprovar THEN
    INSERT INTO public.pontuacoes_missoes(user_id,nucleo_id,missao_id,referencia_tipo,referencia_id,pontos)
      VALUES (v_suporte.conector_id,v_suporte.nucleo_id,'rec-mapeamento-suporte','mapeamento_suporte',p_id,40)
      ON CONFLICT (missao_id,referencia_tipo,referencia_id) DO NOTHING;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.revisar_mapeamento_suporte(uuid,integer,boolean,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.revisar_mapeamento_suporte(uuid,integer,boolean,text) TO authenticated;

COMMIT;
