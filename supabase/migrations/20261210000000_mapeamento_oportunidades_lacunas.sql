BEGIN;

-- Guarda as respostas oficiais estruturadas no próprio registro, preservando
-- as colunas e registros históricos existentes.
ALTER TABLE public.atividades_conectores
  ADD COLUMN IF NOT EXISTS dados_especificos jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Amplia somente o catálogo do trigger já existente. O trigger, as policies e
-- os critérios atuais de status e evidências permanecem inalterados.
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
    ('evento_oficina','tra-mobilizar','mobilizacoes',12),
    ('evento_oficina','tra-oficina','oficinas_realizadas',13),
    ('relatorio','tra-resultado','resultados_articulacao',14)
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

COMMIT;
