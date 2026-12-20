BEGIN;

-- Atividades com vários Conectores participantes (Ambientes, Suporte, Oportunidades,
-- Lacunas e Articulações), com a mesma regra de pontos para todos.
--
-- Estrutura:
--   * conector_participante_id e forma_realizacao ('individual'|'dupla') continuam como estão;
--     'dupla' significa "com outros Conectores".
--   * participantes_adicionais_ids guarda de 0 a 3 outros Conectores (total de até 4 além do autor).
--   * participantes_identificacao passa a ter também a chave 'participantes'
--     (array [{id, nome, nucleo}], autor primeiro). 'responsavel' e 'participante' seguem iguais.
--
-- Pontos (Ambientes e Suporte, que gravam no ledger): quando o ledger recebe a linha do
-- responsável (50 ou 40), um gatilho cria uma linha igual para cada participante, com
-- referencia_tipo '<tipo>_participante'. Os registros já aprovados recebem o crédito
-- retroativo, uma única vez. A trava global (missao_id, referencia_tipo, referencia_id)
-- e as funções de revisão existentes não são alteradas.
--
-- Acesso: participantes adicionais passam a ter a mesma leitura que o participante atual,
-- por políticas novas (as existentes não são alteradas).
-- Pré-requisito: 20261211000001_isolamento_conector_teste.sql aplicada.

DO $$
BEGIN
  IF to_regprocedure('private.is_global_test_connector(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: aplique 20261211000001_isolamento_conector_teste.sql antes desta migration.';
  END IF;
  IF to_regprocedure('private.identificar_conector_atividade(uuid,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: private.identificar_conector_atividade(uuid,boolean).';
  END IF;
  IF to_regprocedure('public.salvar_mapeamento_suporte(uuid,uuid,uuid,public.forma_realizacao_atividade,uuid,public.tipo_suporte_mapeado,text,smallint,jsonb,integer,uuid[],boolean,integer)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: public.salvar_mapeamento_suporte (13 argumentos).';
  END IF;
  IF to_regprocedure('public.salvar_mapeamento_ambiente(uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: public.salvar_mapeamento_ambiente (11 argumentos).';
  END IF;
  IF to_regclass('private.mapeamento_operacoes') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: private.mapeamento_operacoes.';
  END IF;
END;
$$;

-- 1. Colunas e restrições -------------------------------------------------------------

ALTER TABLE public.atividades_conectores
  ADD COLUMN participantes_adicionais_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  ADD CONSTRAINT atividades_adicionais_coerentes CHECK (
    cardinality(participantes_adicionais_ids) <= 3
    AND (cardinality(participantes_adicionais_ids) = 0 OR conector_participante_id IS NOT NULL)
  );
ALTER TABLE public.mapeamentos_ambientes
  ADD COLUMN participantes_adicionais_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  ADD CONSTRAINT mapeamentos_adicionais_coerentes CHECK (
    cardinality(participantes_adicionais_ids) <= 3
    AND (cardinality(participantes_adicionais_ids) = 0 OR conector_participante_id IS NOT NULL)
  );
ALTER TABLE public.mapeamentos_suportes
  ADD COLUMN participantes_adicionais_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  ADD CONSTRAINT suportes_adicionais_coerentes CHECK (
    cardinality(participantes_adicionais_ids) <= 3
    AND (cardinality(participantes_adicionais_ids) = 0 OR conector_participante_id IS NOT NULL)
  );

CREATE INDEX atividades_historico_adicionais ON public.atividades_conectores USING gin (participantes_adicionais_ids)
  WHERE cardinality(participantes_adicionais_ids) > 0;
CREATE INDEX mapeamentos_historico_adicionais ON public.mapeamentos_ambientes USING gin (participantes_adicionais_ids)
  WHERE cardinality(participantes_adicionais_ids) > 0;
CREATE INDEX suportes_historico_adicionais ON public.mapeamentos_suportes USING gin (participantes_adicionais_ids)
  WHERE cardinality(participantes_adicionais_ids) > 0;

-- 2. Validação e snapshot -------------------------------------------------------------

CREATE FUNCTION private.montar_snapshot_participantes(p_autor uuid, p_primeiro uuid, p_adicionais uuid[])
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_adicionais uuid[] := coalesce(p_adicionais, '{}'::uuid[]);
  v_responsavel jsonb;
  v_primeiro jsonb;
  v_lista jsonb;
  v_id uuid;
  v_info jsonb;
BEGIN
  v_responsavel := private.identificar_conector_atividade(p_autor, false);
  IF v_responsavel IS NULL THEN RAISE EXCEPTION 'O responsável deve ser um Conector ativo.'; END IF;
  IF p_primeiro IS NULL THEN
    IF cardinality(v_adicionais) > 0 THEN
      RAISE EXCEPTION 'Selecione outro Conector para a atividade com mais de uma pessoa.';
    END IF;
    RETURN jsonb_build_object('responsavel', v_responsavel, 'participante', NULL,
      'participantes', jsonb_build_array(v_responsavel));
  END IF;
  IF p_primeiro = p_autor THEN RAISE EXCEPTION 'Selecione outro Conector para a atividade em dupla.'; END IF;
  IF array_position(v_adicionais, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Selecione Conectores válidos para a atividade.';
  END IF;
  IF cardinality(v_adicionais) > 3 THEN
    RAISE EXCEPTION 'Uma atividade pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.';
  END IF;
  IF (SELECT count(DISTINCT x) FROM unnest(v_adicionais || p_primeiro) AS x) <> cardinality(v_adicionais) + 1 THEN
    RAISE EXCEPTION 'Selecione cada Conector uma única vez.';
  END IF;
  IF p_autor = ANY (v_adicionais) THEN
    RAISE EXCEPTION 'Quem cadastra a atividade já participa dela. Selecione apenas os outros Conectores.';
  END IF;
  IF private.is_global_test_connector(p_autor) THEN
    RAISE EXCEPTION 'A conta de teste deve registrar atividades individuais.' USING ERRCODE = '42501';
  END IF;
  v_primeiro := private.identificar_conector_atividade(p_primeiro, true);
  IF v_primeiro IS NULL OR private.is_global_test_connector(p_primeiro) THEN
    RAISE EXCEPTION 'O participante selecionado não está disponível.';
  END IF;
  v_lista := jsonb_build_array(v_responsavel, v_primeiro);
  FOREACH v_id IN ARRAY v_adicionais LOOP
    v_info := private.identificar_conector_atividade(v_id, true);
    IF v_info IS NULL OR private.is_global_test_connector(v_id) THEN
      RAISE EXCEPTION 'Um dos participantes selecionados não está disponível.';
    END IF;
    v_lista := v_lista || jsonb_build_array(v_info);
  END LOOP;
  RETURN jsonb_build_object('responsavel', v_responsavel, 'participante', v_primeiro, 'participantes', v_lista);
END;
$$;
REVOKE ALL ON FUNCTION private.montar_snapshot_participantes(uuid, uuid, uuid[])
  FROM PUBLIC, anon, authenticated, service_role;

-- Gatilho existente (atividades_conectores e mapeamentos_ambientes), agora com a lista adicional.
CREATE OR REPLACE FUNCTION private.gravar_participantes_atividade()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_snapshot jsonb;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.conector_id IS DISTINCT FROM OLD.conector_id THEN
      RAISE EXCEPTION 'A autoria da atividade é imutável.';
    END IF;
    IF TG_TABLE_NAME = 'atividades_conectores' AND OLD.status NOT IN ('rascunho', 'ajustes_solicitados')
       AND (NEW.forma_realizacao IS DISTINCT FROM OLD.forma_realizacao
            OR NEW.conector_participante_id IS DISTINCT FROM OLD.conector_participante_id
            OR NEW.participantes_adicionais_ids IS DISTINCT FROM OLD.participantes_adicionais_ids) THEN
      RAISE EXCEPTION 'Os participantes da atividade finalizada estão protegidos.';
    END IF;
    IF NEW.forma_realizacao IS NOT DISTINCT FROM OLD.forma_realizacao
       AND NEW.conector_participante_id IS NOT DISTINCT FROM OLD.conector_participante_id
       AND NEW.participantes_adicionais_ids IS NOT DISTINCT FROM OLD.participantes_adicionais_ids
       AND NOT (OLD.status IN ('rascunho', 'ajustes_solicitados') AND NEW.status NOT IN ('rascunho', 'ajustes_solicitados')) THEN
      NEW.participantes_identificacao := OLD.participantes_identificacao;
      RETURN NEW;
    END IF;
  END IF;

  IF NEW.forma_realizacao IS NULL THEN RAISE EXCEPTION 'Selecione a forma de realização.'; END IF;
  IF NEW.forma_realizacao = 'dupla' THEN
    IF NEW.conector_participante_id IS NULL OR NEW.conector_participante_id = NEW.conector_id THEN
      RAISE EXCEPTION 'Selecione outro Conector para a atividade em dupla.';
    END IF;
  ELSIF NEW.conector_participante_id IS NOT NULL OR cardinality(NEW.participantes_adicionais_ids) > 0 THEN
    RAISE EXCEPTION 'Atividades individuais devem conter apenas o responsável.';
  END IF;
  v_snapshot := private.montar_snapshot_participantes(
    NEW.conector_id, NEW.conector_participante_id, NEW.participantes_adicionais_ids);
  NEW.participantes_identificacao := v_snapshot;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.gravar_participantes_atividade() FROM PUBLIC, anon, authenticated;

DROP TRIGGER gravar_participantes_atividade ON public.atividades_conectores;
CREATE TRIGGER gravar_participantes_atividade
BEFORE INSERT OR UPDATE OF conector_id, forma_realizacao, conector_participante_id, participantes_adicionais_ids, participantes_identificacao, status
ON public.atividades_conectores FOR EACH ROW EXECUTE FUNCTION private.gravar_participantes_atividade();
DROP TRIGGER gravar_participantes_mapeamento ON public.mapeamentos_ambientes;
CREATE TRIGGER gravar_participantes_mapeamento
BEFORE UPDATE OF conector_id, forma_realizacao, conector_participante_id, participantes_adicionais_ids, participantes_identificacao
ON public.mapeamentos_ambientes FOR EACH ROW EXECUTE FUNCTION private.gravar_participantes_atividade();

-- 3. RPCs de salvamento com lista de participantes ----------------------------------------
-- Funcionam como envoltórios das funções atuais, que continuam disponíveis.
-- p_participantes: OUTROS Conectores (1 a 4 quando p_forma = 'dupla'; vazio quando 'individual').

CREATE FUNCTION private.separar_participantes(p_forma public.forma_realizacao_atividade, p_participantes uuid[])
RETURNS TABLE(primeiro uuid, adicionais uuid[])
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE v_lista uuid[] := coalesce(p_participantes, '{}'::uuid[]);
BEGIN
  IF p_forma IS NULL THEN RAISE EXCEPTION 'Selecione a forma de realização.'; END IF;
  IF array_position(v_lista, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Selecione Conectores válidos para a atividade.';
  END IF;
  IF p_forma = 'individual' AND cardinality(v_lista) > 0 THEN
    RAISE EXCEPTION 'Atividade individual não tem outros participantes.';
  END IF;
  IF p_forma = 'dupla' AND cardinality(v_lista) < 1 THEN
    RAISE EXCEPTION 'Adicione ao menos um outro Conector à atividade.';
  END IF;
  IF cardinality(v_lista) > 4 THEN
    RAISE EXCEPTION 'Uma atividade pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.';
  END IF;
  primeiro := v_lista[1];
  adicionais := CASE WHEN cardinality(v_lista) > 1 THEN v_lista[2:cardinality(v_lista)] ELSE '{}'::uuid[] END;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION private.separar_participantes(public.forma_realizacao_atividade, uuid[])
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.salvar_mapeamento_ambiente(
  p_id uuid, p_nome text, p_municipio text, p_tipo public.tipo_ambiente_mapeado,
  p_respostas jsonb, p_forma public.forma_realizacao_atividade,
  p_participantes uuid[], p_enviar boolean, p_evidencias uuid[],
  p_chave_cadastro uuid, p_chave_operacao uuid
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_primeiro uuid;
  v_adicionais uuid[];
  v_repetida boolean;
  v_id uuid;
BEGIN
  SELECT s.primeiro, s.adicionais INTO v_primeiro, v_adicionais
  FROM private.separar_participantes(p_forma, p_participantes) AS s;
  PERFORM private.montar_snapshot_participantes(auth.uid(), v_primeiro, v_adicionais);
  -- Tentativa repetida (mesma chave de operação): a função atual devolve o resultado anterior.
  SELECT EXISTS (SELECT 1 FROM private.mapeamento_operacoes WHERE autor_id = auth.uid() AND chave = p_chave_operacao)
    INTO v_repetida;
  IF NOT v_repetida THEN
    -- Rascunho editável: limpa a lista anterior para a função atual poder trocar a forma de realização.
    UPDATE public.mapeamentos_ambientes SET participantes_adicionais_ids = '{}'::uuid[]
      WHERE conector_id = auth.uid() AND status IN ('rascunho', 'ajustes_solicitados')
        AND cardinality(participantes_adicionais_ids) > 0
        AND (id = p_id OR chave_cadastro = p_chave_cadastro);
  END IF;
  v_id := public.salvar_mapeamento_ambiente(
    p_id, p_nome, p_municipio, p_tipo, p_respostas, p_forma, v_primeiro, coalesce(p_enviar, false),
    coalesce(p_evidencias, '{}'::uuid[]), p_chave_cadastro, p_chave_operacao);
  IF NOT v_repetida THEN
    UPDATE public.mapeamentos_ambientes
      SET participantes_adicionais_ids = v_adicionais
      WHERE id = v_id AND conector_id = auth.uid();
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, public.forma_realizacao_atividade, uuid[], boolean, uuid[], uuid, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, public.forma_realizacao_atividade, uuid[], boolean, uuid[], uuid, uuid)
  TO authenticated;

CREATE FUNCTION public.salvar_mapeamento_suporte(
  p_id uuid, p_chave_cadastro uuid, p_chave_operacao uuid, p_forma public.forma_realizacao_atividade,
  p_participantes uuid[], p_tipo public.tipo_suporte_mapeado, p_municipio text, p_ano smallint,
  p_respostas jsonb, p_versao_catalogo integer, p_evidencias uuid[], p_enviar boolean, p_versao_esperada integer
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_primeiro uuid;
  v_adicionais uuid[];
  v_repetida boolean;
  v_id uuid;
  v_snapshot jsonb;
BEGIN
  SELECT s.primeiro, s.adicionais INTO v_primeiro, v_adicionais
  FROM private.separar_participantes(p_forma, p_participantes) AS s;
  v_snapshot := private.montar_snapshot_participantes(auth.uid(), v_primeiro, v_adicionais);
  -- Tentativa repetida (mesma chave de operação): devolve o resultado anterior sem alterar nada.
  SELECT EXISTS (SELECT 1 FROM private.suporte_operacoes WHERE autor_id = auth.uid() AND chave = p_chave_operacao)
    INTO v_repetida;
  IF NOT v_repetida THEN
    UPDATE public.mapeamentos_suportes SET participantes_adicionais_ids = '{}'::uuid[]
      WHERE conector_id = auth.uid() AND status IN ('rascunho', 'ajustes_solicitados')
        AND cardinality(participantes_adicionais_ids) > 0
        AND (id = p_id OR chave_cadastro = p_chave_cadastro);
  END IF;
  v_id := public.salvar_mapeamento_suporte(
    p_id, p_chave_cadastro, p_chave_operacao, p_forma, v_primeiro, p_tipo, p_municipio, p_ano,
    p_respostas, p_versao_catalogo, p_evidencias, p_enviar, p_versao_esperada);
  IF NOT v_repetida THEN
    UPDATE public.mapeamentos_suportes
      SET participantes_adicionais_ids = v_adicionais,
          participantes_identificacao = v_snapshot
      WHERE id = v_id AND conector_id = auth.uid();
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_mapeamento_suporte(uuid, uuid, uuid, public.forma_realizacao_atividade, uuid[], public.tipo_suporte_mapeado, text, smallint, jsonb, integer, uuid[], boolean, integer)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_suporte(uuid, uuid, uuid, public.forma_realizacao_atividade, uuid[], public.tipo_suporte_mapeado, text, smallint, jsonb, integer, uuid[], boolean, integer)
  TO authenticated;

-- 4. Acesso de leitura dos participantes adicionais (políticas novas, permissivas) ----------

CREATE FUNCTION private.participante_adicional_pode_consultar(p_adicionais uuid[], p_status text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT auth.uid() = ANY (p_adicionais) AND p_status <> 'rascunho'
    AND private.current_nucleo_id() IS NOT NULL AND private.has_role(auth.uid(), 'CONECTOR');
$$;
REVOKE ALL ON FUNCTION private.participante_adicional_pode_consultar(uuid[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.participante_adicional_pode_consultar(uuid[], text) TO authenticated;

CREATE POLICY "Participante adicional pode consultar atividade compartilhada"
ON public.atividades_conectores FOR SELECT TO authenticated
USING (private.participante_adicional_pode_consultar(participantes_adicionais_ids, status));
CREATE POLICY "Participante adicional pode consultar mapeamento compartilhado"
ON public.mapeamentos_ambientes FOR SELECT TO authenticated
USING (private.participante_adicional_pode_consultar(participantes_adicionais_ids, status));
CREATE POLICY "Participante adicional pode consultar suporte compartilhado"
ON public.mapeamentos_suportes FOR SELECT TO authenticated
USING (private.participante_adicional_pode_consultar(participantes_adicionais_ids, status));
CREATE POLICY "Participante adicional pode consultar respostas do mapeamento"
ON public.respostas_mapeamento_ambiente FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
  WHERE m.id = mapeamento_id AND private.participante_adicional_pode_consultar(m.participantes_adicionais_ids, m.status)));
CREATE POLICY "Participante adicional pode consultar revisões do mapeamento"
ON public.revisoes_mapeamento_ambiente FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
  WHERE m.id = mapeamento_id AND private.participante_adicional_pode_consultar(m.participantes_adicionais_ids, m.status)));
CREATE POLICY "Participante adicional pode consultar evidências compartilhadas"
ON public.evidencias_fotograficas FOR SELECT TO authenticated
USING (pronta AND (
  EXISTS (SELECT 1 FROM public.atividades_conectores AS a
    WHERE a.id = atividade_id AND private.participante_adicional_pode_consultar(a.participantes_adicionais_ids, a.status))
  OR EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
    WHERE m.id = mapeamento_id AND private.participante_adicional_pode_consultar(m.participantes_adicionais_ids, m.status))
  OR EXISTS (SELECT 1 FROM public.mapeamentos_suportes AS s
    WHERE s.id = suporte_id AND private.participante_adicional_pode_consultar(s.participantes_adicionais_ids, s.status))
));

-- 5. Participante não revisa a própria atividade (gatilhos novos) -------------------------------

CREATE FUNCTION private.bloquear_revisao_participante_ambiente() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
    WHERE m.id = NEW.mapeamento_id AND NEW.revisor_id = ANY (m.participantes_adicionais_ids)) THEN
    RAISE EXCEPTION 'O responsável e o participante não podem revisar o próprio mapeamento.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER bloquear_revisao_participante BEFORE INSERT ON public.revisoes_mapeamento_ambiente
FOR EACH ROW EXECUTE FUNCTION private.bloquear_revisao_participante_ambiente();

CREATE FUNCTION private.bloquear_revisao_participante_suporte() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.mapeamentos_suportes AS s
    WHERE s.id = NEW.suporte_id AND NEW.revisor_id = ANY (s.participantes_adicionais_ids)) THEN
    RAISE EXCEPTION 'Cadastro indisponível para este revisor.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER bloquear_revisao_participante BEFORE INSERT ON public.revisoes_mapeamento_suporte
FOR EACH ROW EXECUTE FUNCTION private.bloquear_revisao_participante_suporte();

CREATE FUNCTION private.bloquear_revisao_participante_atividade() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.status IN ('enviada', 'em_validacao') AND NEW.status IN ('aprovada', 'ajustes_solicitados')
     AND auth.uid() = ANY (OLD.participantes_adicionais_ids) THEN
    RAISE EXCEPTION 'A atividade não está disponível para revisão por este perfil.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER bloquear_revisao_participante BEFORE UPDATE OF status ON public.atividades_conectores
FOR EACH ROW EXECUTE FUNCTION private.bloquear_revisao_participante_atividade();

-- 6. Pontos para todos os participantes (Ambientes e Suporte) ----------------------------------

CREATE FUNCTION private.creditar_participantes_registro(
  p_missao text, p_tipo text, p_referencia uuid, p_pontos integer, p_nucleo text
)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_ids uuid[];
  v_id uuid;
  v_total integer := 0;
  v_linhas integer;
BEGIN
  IF p_tipo = 'mapeamento_ambiente' THEN
    SELECT array_remove(ARRAY[m.conector_participante_id], NULL) || m.participantes_adicionais_ids INTO v_ids
    FROM public.mapeamentos_ambientes AS m WHERE m.id = p_referencia;
  ELSIF p_tipo = 'mapeamento_suporte' THEN
    SELECT array_remove(ARRAY[s.conector_participante_id], NULL) || s.participantes_adicionais_ids INTO v_ids
    FROM public.mapeamentos_suportes AS s WHERE s.id = p_referencia;
  ELSE
    RETURN 0;
  END IF;
  FOREACH v_id IN ARRAY coalesce(v_ids, '{}'::uuid[]) LOOP
    INSERT INTO public.pontuacoes_missoes (user_id, nucleo_id, missao_id, referencia_tipo, referencia_id, pontos)
    SELECT v_id, coalesce(p.nucleo_id, p_nucleo), p_missao, p_tipo || '_participante',
           md5(p_referencia::text || ':' || v_id::text)::uuid, p_pontos
    FROM (SELECT 1) AS base
    LEFT JOIN public.perfis AS p ON p.user_id = v_id
    WHERE coalesce(p.nucleo_id, p_nucleo) IS NOT NULL
    ON CONFLICT (missao_id, referencia_tipo, referencia_id) DO NOTHING;
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    v_total := v_total + v_linhas;
  END LOOP;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION private.creditar_participantes_registro(text, text, uuid, integer, text)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.creditar_participantes_apos_pontuacao() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM private.creditar_participantes_registro(
    NEW.missao_id, NEW.referencia_tipo, NEW.referencia_id, NEW.pontos, NEW.nucleo_id);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.creditar_participantes_apos_pontuacao() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER creditar_participantes AFTER INSERT ON public.pontuacoes_missoes
FOR EACH ROW WHEN (NEW.referencia_tipo IN ('mapeamento_ambiente', 'mapeamento_suporte'))
EXECUTE FUNCTION private.creditar_participantes_apos_pontuacao();

-- Registros já aprovados: o participante recebe o XP uma única vez.
DO $$
DECLARE v_linha record; v_total integer := 0;
BEGIN
  FOR v_linha IN
    SELECT missao_id, referencia_tipo, referencia_id, pontos, nucleo_id
    FROM public.pontuacoes_missoes
    WHERE referencia_tipo IN ('mapeamento_ambiente', 'mapeamento_suporte')
  LOOP
    v_total := v_total + private.creditar_participantes_registro(
      v_linha.missao_id, v_linha.referencia_tipo, v_linha.referencia_id, v_linha.pontos, v_linha.nucleo_id);
  END LOOP;
  RAISE NOTICE 'Participantes de registros já aprovados que receberam XP: %', v_total;
END;
$$;

COMMIT;
