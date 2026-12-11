BEGIN;

-- Depende de 20261210000000_mapeamento_oportunidades_lacunas.sql, que inclui
-- dados_especificos e o catálogo das duas missões de mapeamento anteriores.

CREATE OR REPLACE FUNCTION private.proteger_situacao_atividade()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_aprovacao_automatica boolean := true;
  v_missoes text[];
  v_fontes text[];
  v_missao_principal text;
BEGIN
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.origem_dados_secundarios AND OLD.missao_id IS NULL AND OLD.tipo_id <> 'ambiente_inovacao' THEN
      RAISE EXCEPTION 'O cadastro de Mapeamento de suporte aguarda o instrumento oficial.';
    END IF;
    IF OLD.status NOT IN ('rascunho', 'ajustes_solicitados') THEN
      RAISE EXCEPTION 'Somente rascunhos e atividades com ajustes solicitados podem ser editados.';
    END IF;
    IF OLD.status = 'ajustes_solicitados' AND NEW.status <> 'em_validacao' THEN
      RAISE EXCEPTION 'Uma atividade com ajustes solicitados só pode ser reenviada.';
    END IF;
    v_aprovacao_automatica := OLD.status = 'rascunho';
  END IF;
  IF NEW.status NOT IN ('rascunho', 'em_validacao') THEN
    RAISE EXCEPTION 'O Conector só pode salvar um rascunho ou enviar a atividade para validação.';
  END IF;
  IF NEW.origem_dados_secundarios AND NEW.missao_id IS NULL AND NEW.tipo_id <> 'ambiente_inovacao' THEN
    RAISE EXCEPTION 'O cadastro de Mapeamento de suporte aguarda o instrumento oficial.';
  END IF;

  SELECT array_agg(missao ORDER BY ordem), array_agg(fonte ORDER BY ordem)
  INTO v_missoes, v_fontes
  FROM (VALUES
    ('mapeamento_ativo','exp-mapear-ator','ativos_inovacao',1),
    ('mapeamento_ativo','exp-ambiente','ambientes_inovacao',2),
    ('ambiente_inovacao','exp-ambiente','ambientes_inovacao',2),
    ('escuta_territorial','exp-escuta','escutas_territoriais',3),
    ('articulacao','con-articulacao','articulacoes',4),
    ('articulacao','con-conexao-atores','conexoes_atores',5),
    ('colaboracao_nucleos','con-outro-nucleo','colaboracoes_internucleos',6),
    ('identificacao_iniciativa','des-iniciativa','iniciativas_reveladas',7),
    ('identificacao_vocacao','des-vocacao','vocacoes_territoriais',8),
    ('identificacao_oportunidade','des-oportunidade','oportunidades_identificadas',9),
    ('mapeamento_oportunidades','des-mapeamento-oportunidades','mapeamento_oportunidades',10),
    ('mapeamento_lacunas','des-mapeamento-lacunas','lacunas_inovacao',11),
    ('articulacoes_realizadas','tra-articulacoes-realizadas','articulacoes_realizadas',12),
    ('evento_oficina','tra-mobilizar','mobilizacoes',13),
    ('evento_oficina','tra-oficina','oficinas_realizadas',14),
    ('relatorio','tra-resultado','resultados_articulacao',15)
  ) AS catalogo(tipo, missao, fonte, ordem)
  WHERE tipo = NEW.tipo_id;
  IF NEW.missao_id IS NOT NULL AND array_position(v_missoes, NEW.missao_id) IS NULL THEN
    RAISE EXCEPTION 'O tipo da atividade não é compatível com a missão.';
  END IF;
  v_missao_principal := coalesce(NEW.missao_id, v_missoes[1]);
  NEW.missoes_relacionadas := coalesce(v_missoes, ARRAY[]::text[]);
  NEW.fonte_contribuicao := v_fontes[array_position(v_missoes, v_missao_principal)];
  SELECT p.demonstrativo INTO NEW.demonstrativo FROM public.perfis AS p
  WHERE p.user_id = (SELECT auth.uid()) AND p.ativo;

  IF NEW.status = 'em_validacao' THEN
    IF v_aprovacao_automatica AND NEW.tipo_id = 'mapeamento_ativo'
       AND (NEW.missao_id IS NULL OR NEW.missao_id IN ('exp-mapear-ator', 'exp-ambiente')) THEN
      NEW.status := 'aprovada';
    ELSIF v_aprovacao_automatica AND NEW.tipo_id = 'ambiente_inovacao'
       AND (NEW.missao_id IS NULL OR NEW.missao_id = 'exp-ambiente') THEN
      NEW.status := 'aprovada';
    END IF;
    IF NEW.evidencias_ids IS NULL OR cardinality(NEW.evidencias_ids) NOT BETWEEN 1 AND 10 THEN
      RAISE EXCEPTION 'O cadastro finalizado deve conter de uma a dez fotos.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Mantém a regra geral de uma a dez fotos para o envio final de atividades.
CREATE OR REPLACE FUNCTION private.vincular_evidencias_fotograficas()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_atividade uuid;
  v_mapeamento uuid;
  v_fonte_obrigatoria boolean := true;
  v_fotos_obrigatorias boolean := true;
  v_total integer;
  v_validas integer;
BEGIN
  IF TG_TABLE_NAME = 'atividades_conectores' THEN
    IF NEW.evidencias_ids IS NULL AND (TG_OP = 'INSERT' OR OLD.evidencias_ids IS NOT NULL) THEN
      RAISE EXCEPTION 'As evidências do cadastro precisam ser informadas.';
    END IF;
    v_atividade := NEW.id;
    v_fonte_obrigatoria := NEW.origem_dados_secundarios
      OR NEW.missao_id IS NOT DISTINCT FROM 'exp-ambiente' OR NEW.tipo_id = 'ambiente_inovacao';
    IF TG_OP = 'UPDATE' AND OLD.evidencias_ids IS NOT NULL AND OLD.status NOT IN ('rascunho', 'ajustes_solicitados')
       AND (NEW.evidencias_ids IS DISTINCT FROM OLD.evidencias_ids
            OR NEW.origem_dados_secundarios IS DISTINCT FROM OLD.origem_dados_secundarios
            OR NEW.status = 'rascunho') THEN
      RAISE EXCEPTION 'As evidências de uma atividade finalizada estão protegidas.';
    END IF;
  ELSE
    v_mapeamento := NEW.id;
  END IF;
  IF NEW.evidencias_ids IS NULL THEN RETURN NULL; END IF;

  v_total := cardinality(NEW.evidencias_ids);
  IF coalesce(array_ndims(NEW.evidencias_ids), 1) <> 1 OR v_total > 10
     OR (NEW.status <> 'rascunho' AND v_fotos_obrigatorias AND v_total < 1) THEN
    RAISE EXCEPTION 'O cadastro finalizado deve conter de uma a dez fotos.';
  END IF;
  PERFORM 1 FROM public.evidencias_fotograficas
    WHERE id = ANY(NEW.evidencias_ids) OR atividade_id = v_atividade OR mapeamento_id = v_mapeamento
    ORDER BY id FOR UPDATE;
  SELECT count(*) INTO v_validas FROM public.evidencias_fotograficas AS e
  WHERE e.id = ANY(NEW.evidencias_ids) AND e.pronta AND e.autor_id = NEW.conector_id
    AND (NOT v_fonte_obrigatoria OR char_length(btrim(e.fonte)) > 0)
    AND ((e.atividade_id IS NOT NULL AND e.atividade_id = v_atividade)
      OR (e.mapeamento_id IS NOT NULL AND e.mapeamento_id = v_mapeamento)
      OR (e.atividade_id IS NULL AND e.mapeamento_id IS NULL AND e.criada_em > now() - interval '24 hours'));
  IF v_validas <> v_total THEN
    RAISE EXCEPTION 'Há fotos duplicadas, sem fonte, indisponíveis ou vinculadas a outro cadastro.';
  END IF;
  UPDATE public.evidencias_fotograficas SET atividade_id = NULL, mapeamento_id = NULL
  WHERE (atividade_id = v_atividade OR mapeamento_id = v_mapeamento)
    AND NOT (id = ANY(NEW.evidencias_ids));
  UPDATE public.evidencias_fotograficas SET atividade_id = v_atividade, mapeamento_id = v_mapeamento
  WHERE id = ANY(NEW.evidencias_ids)
    AND (atividade_id IS DISTINCT FROM v_atividade OR mapeamento_id IS DISTINCT FROM v_mapeamento);
  RETURN NULL;
END;
$$;

-- PDFs privados no bucket existente, vinculados ao ID do registro e acessíveis
-- apenas ao Conector responsável e aos perfis que já podem revisá-lo.
DROP POLICY IF EXISTS "Articulacoes PDF leitura autorizada" ON storage.objects;
CREATE POLICY "Articulacoes PDF leitura autorizada"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'ouvir-documentos'
  AND (storage.foldername(name))[2] = 'atividades'
  AND EXISTS (
    SELECT 1 FROM public.atividades_conectores AS a
    WHERE a.id::text = (storage.foldername(name))[3]
      AND a.conector_id::text = (storage.foldername(name))[1]
      AND EXISTS (SELECT 1 FROM public.perfis AS p WHERE p.user_id = auth.uid() AND p.ativo)
      AND (a.conector_id = auth.uid() OR private.has_role(auth.uid(), 'COORDENACAO') OR private.has_role(auth.uid(), 'ADMINISTRADOR'))
  )
);

DROP POLICY IF EXISTS "Conector envia PDF da propria articulacao" ON storage.objects;
CREATE POLICY "Conector envia PDF da propria articulacao"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'ouvir-documentos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND (storage.foldername(name))[2] = 'atividades'
  AND lower(storage.filename(name)) LIKE '%.pdf'
  AND private.has_role(auth.uid(), 'CONECTOR')
  AND EXISTS (SELECT 1 FROM public.perfis AS p WHERE p.user_id = auth.uid() AND p.ativo)
  AND EXISTS (
    SELECT 1 FROM public.atividades_conectores AS a
    WHERE a.id::text = (storage.foldername(name))[3] AND a.conector_id = auth.uid()
      AND a.status IN ('rascunho', 'ajustes_solicitados')
  )
);

DROP POLICY IF EXISTS "Conector altera PDF da propria articulacao" ON storage.objects;
CREATE POLICY "Conector altera PDF da propria articulacao"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'ouvir-documentos' AND (storage.foldername(name))[1] = auth.uid()::text
  AND (storage.foldername(name))[2] = 'atividades'
  AND private.has_role(auth.uid(), 'CONECTOR')
  AND EXISTS (SELECT 1 FROM public.perfis AS p WHERE p.user_id = auth.uid() AND p.ativo)
  AND EXISTS (SELECT 1 FROM public.atividades_conectores AS a WHERE a.id::text = (storage.foldername(name))[3]
    AND a.conector_id = auth.uid() AND a.status IN ('rascunho', 'ajustes_solicitados'))
)
WITH CHECK (
  bucket_id = 'ouvir-documentos' AND (storage.foldername(name))[1] = auth.uid()::text
  AND (storage.foldername(name))[2] = 'atividades'
  AND lower(storage.filename(name)) LIKE '%.pdf'
  AND private.has_role(auth.uid(), 'CONECTOR')
  AND EXISTS (SELECT 1 FROM public.perfis AS p WHERE p.user_id = auth.uid() AND p.ativo)
  AND EXISTS (SELECT 1 FROM public.atividades_conectores AS a WHERE a.id::text = (storage.foldername(name))[3]
    AND a.conector_id = auth.uid() AND a.status IN ('rascunho', 'ajustes_solicitados'))
);

DROP POLICY IF EXISTS "Conector remove PDF da propria articulacao" ON storage.objects;
CREATE POLICY "Conector remove PDF da propria articulacao"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'ouvir-documentos' AND (storage.foldername(name))[1] = auth.uid()::text
  AND (storage.foldername(name))[2] = 'atividades'
  AND private.has_role(auth.uid(), 'CONECTOR')
  AND EXISTS (SELECT 1 FROM public.perfis AS p WHERE p.user_id = auth.uid() AND p.ativo)
  AND EXISTS (SELECT 1 FROM public.atividades_conectores AS a WHERE a.id::text = (storage.foldername(name))[3]
    AND a.conector_id = auth.uid() AND a.status IN ('rascunho', 'ajustes_solicitados'))
);

COMMIT;
