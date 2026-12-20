BEGIN;

-- Entrevistas do Ouvir com mais de um Conector.
--
-- Regras:
--   * A entrevista continua tendo UM autor (entrevistas_ouvir.conector_id) e UM Núcleo,
--     e conta uma única vez como registro oficial.
--   * A lista de participantes fica em respostas_entrevista_ouvir.identificacao ->
--     'participantes' (array ordenado de {id, nome, nucleo}); o primeiro é sempre o autor.
--     Limite: 5 participantes no total (autor + até 4 outros Conectores).
--   * forma_realizacao continua com os valores 'individual' e 'dupla'. O valor 'dupla'
--     significa, a partir desta migration, "com outros Conectores" (1 a 4 além do autor);
--     o valor foi mantido para não alterar enviar_entrevista_ouvir nem os relatórios.
--   * Entrada aceita: 'participantes_ids' (array de UUIDs dos OUTROS Conectores) ou, por
--     compatibilidade com o aplicativo anterior, responsavel_1_id/responsavel_2_id.
--     Os campos responsavel_1_* e responsavel_2_* continuam sendo gravados
--     (autor e primeiro participante adicional) para os relatórios existentes.
--   * Na aprovação, cada participante recebe 100 XP. O autor segue com a linha atual do
--     ledger (referencia_tipo 'entrevista_ouvir'); os demais recebem uma linha com
--     referencia_tipo 'entrevista_ouvir_participante' e referencia_id derivado de
--     (entrevista, pessoa). A trava global (missao_id, referencia_tipo, referencia_id)
--     não é alterada.
--   * Duplas já aprovadas recebem retroativamente os 100 XP do parceiro (uma única vez).

DO $$
BEGIN
  IF to_regprocedure('private.is_global_test_connector(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: aplique 20261211000001_isolamento_conector_teste.sql antes desta migration.';
  END IF;
  IF to_regprocedure('private.identificar_conector_entrevista_ouvir(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: private.identificar_conector_entrevista_ouvir(uuid).';
  END IF;
  IF to_regprocedure('public.avaliar_entrevista_ouvir(uuid,public.decisao_entrevista_ouvir,text)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: public.avaliar_entrevista_ouvir.';
  END IF;
END;
$$;

-- Conjunto de Conectores participantes de uma entrevista (inclui o autor).
-- Lê o formato novo e o formato anterior (responsavel_1_id / responsavel_2_id).
CREATE OR REPLACE FUNCTION private.participantes_entrevista_ouvir(p_identificacao jsonb, p_dono uuid)
RETURNS TABLE(user_id uuid)
LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH brutos AS (
    SELECT p_dono AS id
    UNION ALL
    SELECT nullif(item ->> 'id', '')::uuid
    FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(p_identificacao -> 'participantes') = 'array'
           THEN p_identificacao -> 'participantes' ELSE '[]'::jsonb END
    ) AS item
    UNION ALL
    SELECT nullif(p_identificacao ->> 'responsavel_1_id', '')::uuid
    UNION ALL
    SELECT nullif(p_identificacao ->> 'responsavel_2_id', '')::uuid
  )
  SELECT DISTINCT b.id FROM brutos AS b WHERE b.id IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION private.participantes_entrevista_ouvir(jsonb, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- Validação e snapshots da lista de participantes (gatilho já existente).
CREATE OR REPLACE FUNCTION private.registrar_responsaveis_entrevista_ouvir()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_dono uuid;
  v_forma text;
  v_outros uuid[] := '{}';
  v_todos uuid[];
  v_id uuid;
  v_item jsonb;
  v_brutos jsonb;
  v_r1 uuid;
  v_r2 uuid;
  v_anterior jsonb;
  v_previos jsonb := '{}'::jsonb;
  v_info jsonb;
  v_lista jsonb := '[]'::jsonb;
BEGIN
  IF jsonb_typeof(NEW.identificacao) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Confira a identificação da entrevista.';
  END IF;

  -- Mudança apenas de status: os participantes já foram validados quando foram gravados.
  IF TG_OP = 'UPDATE' AND NEW.identificacao IS NOT DISTINCT FROM OLD.identificacao THEN
    RETURN NEW;
  END IF;

  SELECT e.conector_id INTO v_dono
  FROM public.entrevistas_ouvir AS e
  WHERE e.id = NEW.entrevista_id;
  IF v_dono IS NULL THEN RAISE EXCEPTION 'Entrevista não encontrada.'; END IF;

  v_forma := NEW.identificacao ->> 'forma_realizacao';
  IF v_forma IS NULL OR v_forma NOT IN ('individual', 'dupla') THEN
    RAISE EXCEPTION 'Selecione a forma de realização da entrevista: Individual ou Com outros Conectores.';
  END IF;

  -- Entrada: lista de OUTROS Conectores (novo) ou par responsavel_1/responsavel_2 (anterior).
  IF NEW.identificacao ? 'participantes_ids' THEN
    v_brutos := NEW.identificacao -> 'participantes_ids';
    IF jsonb_typeof(v_brutos) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Selecione Conectores válidos para a entrevista.';
    END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_brutos) LOOP
      BEGIN
        v_id := nullif(btrim(v_item #>> '{}'), '')::uuid;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'Selecione Conectores válidos para a entrevista.';
      END;
      IF v_id IS NULL THEN
        RAISE EXCEPTION 'Selecione Conectores válidos para a entrevista.';
      END IF;
      v_outros := v_outros || v_id;
    END LOOP;
  ELSIF v_forma = 'dupla' THEN
    BEGIN
      v_r1 := nullif(btrim(NEW.identificacao ->> 'responsavel_1_id'), '')::uuid;
      v_r2 := nullif(btrim(NEW.identificacao ->> 'responsavel_2_id'), '')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Selecione Conectores válidos para a entrevista.';
    END;
    IF v_r1 IS NULL OR v_r2 IS NULL THEN
      RAISE EXCEPTION 'Selecione os Conectores participantes da entrevista.';
    END IF;
    IF v_r1 = v_r2 THEN
      RAISE EXCEPTION 'Selecione Conectores diferentes para a entrevista.';
    END IF;
    IF v_dono = v_r1 THEN
      v_outros := ARRAY[v_r2];
    ELSIF v_dono = v_r2 THEN
      v_outros := ARRAY[v_r1];
    ELSE
      RAISE EXCEPTION 'Quem cadastra a entrevista deve ser um dos participantes.';
    END IF;
  END IF;

  IF v_forma = 'individual' THEN
    IF cardinality(v_outros) > 0 THEN
      RAISE EXCEPTION 'Entrevista individual não tem outros participantes. Escolha "Com outros Conectores" ou remova a lista.';
    END IF;
  ELSE
    IF cardinality(v_outros) < 1 THEN
      RAISE EXCEPTION 'Adicione ao menos um outro Conector à entrevista.';
    END IF;
    IF cardinality(v_outros) > 4 THEN
      RAISE EXCEPTION 'Uma entrevista pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.';
    END IF;
    IF v_dono = ANY (v_outros) THEN
      RAISE EXCEPTION 'Quem cadastra a entrevista já participa dela. Selecione apenas os outros Conectores.';
    END IF;
    IF (SELECT count(DISTINCT x) FROM unnest(v_outros) AS x) <> cardinality(v_outros) THEN
      RAISE EXCEPTION 'Selecione cada Conector uma única vez.';
    END IF;
  END IF;

  IF cardinality(v_outros) > 0 THEN
    IF private.is_global_test_connector(v_dono) THEN
      RAISE EXCEPTION 'A conta de teste deve registrar entrevistas individuais.' USING ERRCODE = '42501';
    END IF;
    FOREACH v_id IN ARRAY v_outros LOOP
      IF private.is_global_test_connector(v_id) THEN
        RAISE EXCEPTION 'A conta de teste não pode participar de entrevistas.' USING ERRCODE = '42501';
      END IF;
    END LOOP;
  END IF;

  -- Snapshots anteriores (preservam nome e Núcleo mesmo se o Conector for desativado depois).
  IF TG_OP = 'UPDATE' THEN
    v_anterior := OLD.identificacao;
  ELSE
    SELECT r.identificacao INTO v_anterior
    FROM public.respostas_entrevista_ouvir AS r
    WHERE r.entrevista_id = NEW.entrevista_id AND r.versao < NEW.versao
    ORDER BY r.versao DESC
    LIMIT 1;
  END IF;
  IF v_anterior IS NOT NULL THEN
    FOR v_item IN
      SELECT value FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(v_anterior -> 'participantes') = 'array'
             THEN v_anterior -> 'participantes' ELSE '[]'::jsonb END
      )
    LOOP
      IF nullif(v_item ->> 'id', '') IS NOT NULL
         AND nullif(v_item ->> 'nome', '') IS NOT NULL
         AND nullif(v_item ->> 'nucleo', '') IS NOT NULL THEN
        v_previos := v_previos || jsonb_build_object(
          v_item ->> 'id',
          jsonb_build_object('nome', v_item ->> 'nome', 'nucleo', v_item ->> 'nucleo')
        );
      END IF;
    END LOOP;
    FOR v_item IN
      SELECT jsonb_build_object('id', v_anterior ->> ('responsavel_' || n || '_id'),
                                'nome', v_anterior ->> ('responsavel_' || n || '_nome'),
                                'nucleo', v_anterior ->> ('responsavel_' || n || '_nucleo'))
      FROM generate_series(1, 2) AS n
    LOOP
      IF nullif(v_item ->> 'id', '') IS NOT NULL
         AND nullif(v_item ->> 'nome', '') IS NOT NULL
         AND nullif(v_item ->> 'nucleo', '') IS NOT NULL
         AND NOT v_previos ? (v_item ->> 'id') THEN
        v_previos := v_previos || jsonb_build_object(
          v_item ->> 'id',
          jsonb_build_object('nome', v_item ->> 'nome', 'nucleo', v_item ->> 'nucleo')
        );
      END IF;
    END LOOP;
  END IF;

  v_todos := ARRAY[v_dono] || v_outros;
  FOREACH v_id IN ARRAY v_todos LOOP
    v_info := v_previos -> v_id::text;
    IF v_info IS NULL THEN
      v_info := private.identificar_conector_entrevista_ouvir(v_id);
    END IF;
    IF v_info IS NULL THEN
      IF v_id = v_dono THEN
        RAISE EXCEPTION 'O Conector responsável não está ativo e autorizado.' USING ERRCODE = '42501';
      END IF;
      RAISE EXCEPTION 'Um dos Conectores selecionados não está ativo e autorizado.' USING ERRCODE = '42501';
    END IF;
    v_lista := v_lista || jsonb_build_array(jsonb_build_object(
      'id', v_id::text, 'nome', v_info ->> 'nome', 'nucleo', v_info ->> 'nucleo'
    ));
  END LOOP;

  NEW.identificacao := NEW.identificacao - 'participantes_ids';
  NEW.identificacao := jsonb_set(NEW.identificacao, '{forma_realizacao}', to_jsonb(v_forma), true);
  NEW.identificacao := jsonb_set(NEW.identificacao, '{participantes}', v_lista, true);
  NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_1_id}', v_lista -> 0 -> 'id', true);
  NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_1_nome}', v_lista -> 0 -> 'nome', true);
  NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_1_nucleo}', v_lista -> 0 -> 'nucleo', true);
  IF cardinality(v_outros) = 0 THEN
    NEW.identificacao := NEW.identificacao - ARRAY[
      'responsavel_2_id', 'responsavel_2_nome', 'responsavel_2_nucleo'
    ];
  ELSE
    NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_2_id}', v_lista -> 1 -> 'id', true);
    NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_2_nome}', v_lista -> 1 -> 'nome', true);
    NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_2_nucleo}', v_lista -> 1 -> 'nucleo', true);
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.registrar_responsaveis_entrevista_ouvir() FROM PUBLIC, anon, authenticated;

-- Diretório: todos os Conectores ativos, sem a conta global de teste.
CREATE OR REPLACE FUNCTION public.listar_conectores_responsaveis_ouvir()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_resultado jsonb;
BEGIN
  IF auth.uid() IS NULL
     OR private.identificar_conector_entrevista_ouvir(auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Somente Conectores ativos e autorizados podem consultar o diretório.'
      USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', diretorio.id,
      'nome', diretorio.nome,
      'nucleo', diretorio.nucleo,
      'tipo', diretorio.tipo
    ) ORDER BY diretorio.nome, diretorio.nucleo, diretorio.id
  ), '[]'::jsonb)
  INTO v_resultado
  FROM (
    SELECT
      p.user_id::text AS id,
      p.nome,
      coalesce(n.nome, 'Sem Núcleo fixo') AS nucleo,
      'perfil'::text AS tipo
    FROM public.perfis AS p
    JOIN public.user_roles AS r ON r.user_id = p.user_id AND r.role = 'CONECTOR'
    JOIN public.conectores_autorizados AS a
      ON a.claimed_by = p.user_id
     AND a.role = 'CONECTOR'
     AND a.ativo
     AND NOT a.demonstrativo
    LEFT JOIN public.nucleos_territoriais AS n ON n.id = p.nucleo_id
    WHERE p.ativo AND NOT p.demonstrativo
      AND NOT private.is_global_test_connector(p.user_id)

    UNION ALL

    SELECT
      a.id::text AS id,
      a.nome,
      coalesce(n.nome, 'Sem Núcleo fixo') AS nucleo,
      'autorizacao'::text AS tipo
    FROM public.conectores_autorizados AS a
    LEFT JOIN public.nucleos_territoriais AS n ON n.id = a.nucleo_id
    WHERE a.role = 'CONECTOR'
      AND a.ativo
      AND NOT a.demonstrativo
      AND a.claimed_by IS NULL
  ) AS diretorio;

  RETURN v_resultado;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_conectores_responsaveis_ouvir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_conectores_responsaveis_ouvir() TO authenticated;

-- Avaliação: 100 XP para cada participante quando a entrevista é aprovada.
CREATE OR REPLACE FUNCTION public.avaliar_entrevista_ouvir(
  p_entrevista_id uuid, p_decisao public.decisao_entrevista_ouvir, p_justificativa text
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, private AS $$
DECLARE
  v_resposta_id uuid; v_conector uuid; v_nucleo text; v_avaliador_nome text;
  v_identificacao jsonb; v_participante uuid;
BEGIN
  SELECT r.id, e.conector_id, e.nucleo_id, r.identificacao
    INTO v_resposta_id, v_conector, v_nucleo, v_identificacao
  FROM public.entrevistas_ouvir e JOIN public.respostas_entrevista_ouvir r ON r.entrevista_id = e.id AND r.versao = e.versao_atual
  WHERE e.id = p_entrevista_id AND e.status = 'pendente_validacao' AND r.status = 'pendente_validacao'
  FOR UPDATE OF e, r;
  IF NOT FOUND THEN RAISE EXCEPTION 'A entrevista não está pendente de validação.'; END IF;
  IF auth.uid() = v_conector OR EXISTS (
    SELECT 1 FROM private.participantes_entrevista_ouvir(v_identificacao, v_conector) AS pt
    WHERE pt.user_id = auth.uid()
  ) THEN RAISE EXCEPTION 'Não é permitido validar a própria entrevista.' USING ERRCODE = '42501'; END IF;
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

    FOR v_participante IN
      SELECT pt.user_id FROM private.participantes_entrevista_ouvir(v_identificacao, v_conector) AS pt
      WHERE pt.user_id <> v_conector
      ORDER BY pt.user_id
    LOOP
      INSERT INTO public.pontuacoes_missoes
        (user_id, nucleo_id, missao_id, referencia_tipo, referencia_id, pontos)
      VALUES (
        v_participante,
        coalesce((SELECT p.nucleo_id FROM public.perfis AS p WHERE p.user_id = v_participante), v_nucleo),
        'exp-escuta', 'entrevista_ouvir_participante',
        md5(p_entrevista_id::text || ':' || v_participante::text)::uuid, 100
      )
      ON CONFLICT (missao_id, referencia_tipo, referencia_id) DO NOTHING;
    END LOOP;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.avaliar_entrevista_ouvir(uuid, public.decisao_entrevista_ouvir, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.avaliar_entrevista_ouvir(uuid, public.decisao_entrevista_ouvir, text) TO authenticated;

-- Duplas já aprovadas: o parceiro recebe os 100 XP uma única vez.
DO $$
DECLARE v_inseridos integer;
BEGIN
  INSERT INTO public.pontuacoes_missoes
    (user_id, nucleo_id, missao_id, referencia_tipo, referencia_id, pontos)
  SELECT pt.user_id, coalesce(p.nucleo_id, e.nucleo_id), 'exp-escuta',
         'entrevista_ouvir_participante',
         md5(e.id::text || ':' || pt.user_id::text)::uuid, 100
  FROM public.entrevistas_ouvir AS e
  JOIN public.respostas_entrevista_ouvir AS r
    ON r.entrevista_id = e.id AND r.versao = e.versao_atual
  CROSS JOIN LATERAL private.participantes_entrevista_ouvir(r.identificacao, e.conector_id) AS pt
  LEFT JOIN public.perfis AS p ON p.user_id = pt.user_id
  WHERE e.status = 'aprovada' AND r.status = 'aprovada'
    AND pt.user_id <> e.conector_id
    AND coalesce(p.nucleo_id, e.nucleo_id) IS NOT NULL
  ON CONFLICT (missao_id, referencia_tipo, referencia_id) DO NOTHING;
  GET DIAGNOSTICS v_inseridos = ROW_COUNT;
  RAISE NOTICE 'Participantes de entrevistas já aprovadas que receberam 100 XP: %', v_inseridos;
END;
$$;

-- Histórico do participante: apenas instrumento, autor, data, situação e pontos.
-- Não expõe respostas, termo, caderno de campo nem dados do entrevistado.
CREATE OR REPLACE FUNCTION public.listar_minhas_participacoes_ouvir()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_resultado jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Entre para consultar suas participações.' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(item ORDER BY (item ->> 'data') DESC, item ->> 'entrevista_id'), '[]'::jsonb)
  INTO v_resultado
  FROM (
    SELECT jsonb_build_object(
      'entrevista_id', e.id,
      'instrumento', e.instrumento,
      'autor_nome', coalesce(r.identificacao -> 'participantes' -> 0 ->> 'nome', r.identificacao ->> 'responsavel_1_nome'),
      'situacao', CASE WHEN e.status = 'aprovada' THEN 'aprovada' ELSE 'pendente_validacao' END,
      'pontos', CASE WHEN e.status = 'aprovada' THEN 100 ELSE 0 END,
      'data', coalesce(a.avaliado_em, r.enviado_em, e.atualizado_em)
    ) AS item
    FROM public.entrevistas_ouvir AS e
    JOIN public.respostas_entrevista_ouvir AS r
      ON r.entrevista_id = e.id AND r.versao = e.versao_atual
    LEFT JOIN public.avaliacoes_entrevista_ouvir AS a ON a.resposta_id = r.id
    WHERE e.status IN ('pendente_validacao', 'aprovada')
      AND e.conector_id <> auth.uid()
      AND EXISTS (
        SELECT 1 FROM private.participantes_entrevista_ouvir(r.identificacao, e.conector_id) AS pt
        WHERE pt.user_id = auth.uid()
      )
  ) AS t;

  RETURN v_resultado;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_minhas_participacoes_ouvir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_minhas_participacoes_ouvir() TO authenticated;

COMMIT;
