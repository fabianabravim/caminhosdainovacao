BEGIN;

-- A política coletiva permanece válida para envios. Rascunhos são privados
-- mesmo quando o participante ou outro Conector pertence ao mesmo Núcleo.
CREATE POLICY "Rascunhos de atividades visíveis somente para o responsável"
ON public.atividades_conectores AS RESTRICTIVE FOR SELECT TO authenticated
USING (status <> 'rascunho' OR conector_id = (SELECT auth.uid()));

-- Conectores podem salvar e enviar. A decisão de aprovar é exclusiva da
-- Coordenação ou da regra de aprovação automática aplicada pelo banco.
ALTER POLICY "Connectors can update their own activities"
ON public.atividades_conectores
USING (conector_id = auth.uid() AND nucleo_id = private.current_nucleo_id()
  AND private.has_role(auth.uid(), 'CONECTOR'))
WITH CHECK (conector_id = auth.uid() AND nucleo_id = private.current_nucleo_id()
  AND private.has_role(auth.uid(), 'CONECTOR'));

ALTER POLICY "Connectors can delete their own activities"
ON public.atividades_conectores
USING (conector_id = auth.uid() AND status = 'rascunho'
  AND nucleo_id = private.current_nucleo_id() AND private.has_role(auth.uid(), 'CONECTOR'));

CREATE FUNCTION private.proteger_situacao_atividade()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_aprovacao_automatica boolean := true;
  v_missoes text[];
  v_fontes text[];
  v_missao_principal text;
BEGIN
  -- A revisão autorizada roda com a identidade do proprietário da RPC.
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

  -- O fluxo anterior de Suporte não tinha missao_id e enviava esta marca.
  -- Ambiente genérico já usava a mesma marca e conserva seu fluxo legado.
  IF NEW.origem_dados_secundarios AND NEW.missao_id IS NULL AND NEW.tipo_id <> 'ambiente_inovacao' THEN
    RAISE EXCEPTION 'O cadastro de Mapeamento de suporte aguarda o instrumento oficial.';
  END IF;

  -- Deriva os campos usados em indicadores a partir do catálogo vigente,
  -- na mesma ordem definida em missoes.config.ts.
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
    ('evento_oficina','tra-mobilizar','mobilizacoes',10),
    ('evento_oficina','tra-oficina','oficinas_realizadas',11),
    ('relatorio','tra-resultado','resultados_articulacao',12)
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
    -- Equivalente às duas missões automáticas já cadastradas e aos tipos
    -- compatíveis. O cliente não escolhe a situação nem a fonte da aprovação.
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
REVOKE ALL ON FUNCTION private.proteger_situacao_atividade() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER proteger_situacao_atividade
BEFORE INSERT OR UPDATE ON public.atividades_conectores
FOR EACH ROW EXECUTE FUNCTION private.proteger_situacao_atividade();

CREATE FUNCTION public.revisar_atividade_conector(p_id uuid, p_aprovar boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(), 'COORDENACAO')
     OR NOT EXISTS (SELECT 1 FROM public.perfis WHERE user_id = auth.uid() AND ativo) THEN
    RAISE EXCEPTION 'Somente a Coordenação pode revisar atividades.';
  END IF;
  IF p_aprovar IS NULL THEN RAISE EXCEPTION 'Informe a decisão da revisão.'; END IF;
  UPDATE public.atividades_conectores
  SET status = CASE WHEN p_aprovar THEN 'aprovada' ELSE 'ajustes_solicitados' END
  WHERE id = p_id AND conector_id <> auth.uid()
    AND conector_participante_id IS DISTINCT FROM auth.uid()
    AND NOT (origem_dados_secundarios AND missao_id IS NULL AND tipo_id <> 'ambiente_inovacao')
    AND status IN ('enviada', 'em_validacao');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A atividade não está disponível para revisão por este perfil.';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.revisar_atividade_conector(uuid, boolean) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.revisar_atividade_conector(uuid, boolean) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.diretorio_participantes_atividade() FROM service_role;
REVOKE EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[]) FROM service_role;
REVOKE EXECUTE ON FUNCTION private.salvar_mapeamento_com_evidencias(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean, uuid[]) FROM service_role;
REVOKE EXECUTE ON FUNCTION private.salvar_mapeamento_catalogo_v1(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean) FROM service_role;
REVOKE EXECUTE ON FUNCTION private.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean) FROM service_role;

ALTER FUNCTION public.revisar_mapeamento_ambiente(uuid, uuid, boolean, text) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.revisar_mapeamento_ambiente(uuid, uuid, boolean, text)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.revisar_mapeamento_ambiente(
  p_id uuid, p_revisor_id uuid, p_aprovar boolean, p_comentario text
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_mapeamento public.mapeamentos_ambientes%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' OR p_revisor_id IS NULL THEN
    RAISE EXCEPTION 'A revisão deve ser realizada pelo fluxo administrativo do servidor.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.perfis WHERE user_id = p_revisor_id AND ativo) THEN
    RAISE EXCEPTION 'O revisor precisa ter um perfil ativo.';
  END IF;
  IF p_aprovar IS NULL THEN RAISE EXCEPTION 'Informe a decisão da revisão.'; END IF;
  SELECT * INTO v_mapeamento FROM public.mapeamentos_ambientes WHERE id = p_id FOR UPDATE;
  IF p_revisor_id IN (v_mapeamento.conector_id, v_mapeamento.conector_participante_id) THEN
    RAISE EXCEPTION 'O responsável e o participante não podem revisar o próprio mapeamento.';
  END IF;
  PERFORM private.revisar_mapeamento_ambiente(p_id, p_revisor_id, p_aprovar, p_comentario);
END;
$$;
REVOKE ALL ON FUNCTION public.revisar_mapeamento_ambiente(uuid, uuid, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revisar_mapeamento_ambiente(uuid, uuid, boolean, text) TO service_role;

COMMIT;
