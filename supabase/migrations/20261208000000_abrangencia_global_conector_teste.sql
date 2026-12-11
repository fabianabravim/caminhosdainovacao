BEGIN;

ALTER TABLE public.conectores_autorizados
  ADD COLUMN IF NOT EXISTS global_test_scope boolean NOT NULL DEFAULT false;
-- Uma coluna preexistente pode ser nullable. NULL nunca concede abrangência.
UPDATE public.conectores_autorizados
SET global_test_scope = false
WHERE global_test_scope IS NULL;
ALTER TABLE public.conectores_autorizados
  ALTER COLUMN global_test_scope SET DEFAULT false,
  ALTER COLUMN global_test_scope SET NOT NULL;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.conectores_autorizados WHERE global_test_scope) > 1 THEN
    RAISE EXCEPTION 'Mais de uma autorização está marcada com abrangência global de teste.';
  END IF;
END;
$$;
CREATE UNIQUE INDEX IF NOT EXISTS conectores_autorizados_global_test_scope_unico
  ON public.conectores_autorizados (global_test_scope) WHERE global_test_scope;

CREATE OR REPLACE FUNCTION private.is_global_test_connector()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT auth.uid() IS NOT NULL AND private.has_role(auth.uid(), 'CONECTOR') AND EXISTS (
    SELECT 1 FROM public.conectores_autorizados AS a
    JOIN public.perfis AS p ON p.user_id = a.claimed_by
    WHERE a.claimed_by = auth.uid() AND a.role = 'CONECTOR' AND a.ativo
      AND a.global_test_scope AND p.ativo
  );
$$;
REVOKE ALL ON FUNCTION private.is_global_test_connector() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_global_test_connector() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.current_nucleo_id()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN private.is_global_test_connector()
      AND nullif(current_setting('rota.mapeamento_nucleo_id', true), '') IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.nucleos_territoriais n
        WHERE n.id = nullif(current_setting('rota.mapeamento_nucleo_id', true), ''))
      THEN nullif(current_setting('rota.mapeamento_nucleo_id', true), '')
    ELSE (SELECT p.nucleo_id FROM public.perfis p WHERE p.user_id = auth.uid() AND p.ativo = true)
  END;
$$;
REVOKE ALL ON FUNCTION private.current_nucleo_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_nucleo_id() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.identificar_conector_atividade(p_id uuid, p_excluir_demonstrativos boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', p.user_id, 'nome', p.nome, 'nucleo', n.nome)
  FROM public.perfis AS p
  LEFT JOIN public.nucleos_territoriais AS n ON n.id = p.nucleo_id
  WHERE p.user_id = p_id AND p.ativo AND private.has_role(p.user_id, 'CONECTOR')
    AND (n.id IS NOT NULL OR (p_id = auth.uid() AND private.is_global_test_connector()))
    AND (NOT p_excluir_demonstrativos OR NOT p.demonstrativo);
$$;
REVOKE ALL ON FUNCTION private.identificar_conector_atividade(uuid, boolean) FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION private.salvar_mapeamento_catalogo_v1(
  p_id uuid,
  p_nome text,
  p_municipio text,
  p_tipo public.tipo_ambiente_mapeado,
  p_respostas jsonb,
  p_enviar boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_nucleo_id text;
  v_id uuid;
  v_status text;
  v_versao integer;
  v_duplicado uuid;
  v_duplicado_legado boolean;
  v_identificacao jsonb;
  v_especificas jsonb;
BEGIN
  IF v_user_id IS NULL OR NOT private.has_role(v_user_id, 'CONECTOR') THEN
    RAISE EXCEPTION 'Somente Conectores autenticados podem cadastrar ambientes.';
  END IF;

  v_nucleo_id := nullif(current_setting('rota.mapeamento_nucleo_id', true), '');
  IF v_nucleo_id IS NOT NULL THEN
    IF NOT private.is_global_test_connector()
      OR NOT EXISTS (SELECT 1 FROM public.nucleos_territoriais WHERE id = v_nucleo_id) THEN
      RAISE SQLSTATE 'PT403' USING MESSAGE = 'Núcleo inválido para abrangência global de teste.';
    END IF;
  ELSE
    SELECT nucleo_id INTO v_nucleo_id
    FROM public.perfis
    WHERE user_id = v_user_id AND ativo = true;
    IF v_nucleo_id IS NULL THEN
      RAISE EXCEPTION 'O perfil ativo precisa estar vinculado a um Núcleo Territorial.';
    END IF;
  END IF;

  IF jsonb_typeof(p_respostas) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'As respostas do mapeamento precisam formar um objeto JSON.';
  END IF;

  IF p_enviar THEN
    v_identificacao := p_respostas -> 'identificacao';
    IF coalesce(nullif(btrim(p_nome), ''), '') = ''
      OR coalesce(nullif(btrim(p_municipio), ''), '') = ''
      OR p_tipo IS NULL
      OR jsonb_typeof(v_identificacao) IS DISTINCT FROM 'object'
      OR coalesce(nullif(btrim(v_identificacao ->> 'endereco'), ''), '') = ''
      OR coalesce(nullif(btrim(v_identificacao ->> 'anoInicio'), ''), '') = ''
      OR coalesce(nullif(btrim(v_identificacao ->> 'objetivo'), ''), '') = ''
      OR coalesce(nullif(btrim(v_identificacao ->> 'publicoAlvo'), ''), '') = ''
      OR coalesce(nullif(btrim(v_identificacao ->> 'mantenedor'), ''), '') = ''
      OR coalesce(nullif(btrim(v_identificacao ->> 'fontesFinanciamento'), ''), '') = ''
      OR coalesce(nullif(btrim(v_identificacao ->> 'produtosServicos'), ''), '') = ''
      OR (p_tipo = 'outro' AND coalesce(nullif(btrim(v_identificacao ->> 'tipoOutro'), ''), '') = '')
      OR (
        v_identificacao ->> 'publicoAlvo' = 'Outro:'
        AND coalesce(nullif(btrim(v_identificacao ->> 'publicoAlvoOutro'), ''), '') = ''
      )
      OR (
        v_identificacao ->> 'fontesFinanciamento' = 'Outra:'
        AND coalesce(nullif(btrim(v_identificacao ->> 'fonteFinanciamentoOutra'), ''), '') = ''
      )
      OR (
        v_identificacao ->> 'produtosServicos' = 'Outros:'
        AND coalesce(nullif(btrim(v_identificacao ->> 'produtosServicosOutros'), ''), '') = ''
      )
      OR jsonb_typeof(p_respostas -> 'especificas') IS DISTINCT FROM 'object'
      OR coalesce(nullif(btrim(p_respostas ->> 'observacoes'), ''), '') = '' THEN
      RAISE EXCEPTION 'Preencha os campos obrigatórios antes de enviar o mapeamento.';
    END IF;

    v_especificas := p_respostas -> 'especificas';
    IF CASE p_tipo
      WHEN 'incubadora' THEN
        coalesce(nullif(btrim(v_especificas ->> 'naturezaJuridica'), ''), '') = ''
        OR v_especificas ->> 'vinculoInstitucional' IS NULL
        OR coalesce(nullif(btrim(v_especificas ->> 'modeloIncubacao'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'setoresIncubadas'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'processoSelecao'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'avaliacaoResultados'), ''), '') = ''
        OR (
          v_especificas ->> 'vinculoInstitucional' = 'true'
          AND coalesce(nullif(btrim(v_especificas ->> 'vinculoInstitucional_detalhe'), ''), '') = ''
        )
        OR (
          v_especificas ->> 'processoSelecao' = 'processoSelecao_0'
          AND coalesce(nullif(btrim(v_especificas ->> 'processoSelecao_detalhe_processoSelecao_0'), ''), '') = ''
        )
        OR (
          v_especificas ->> 'naturezaJuridica' = 'naturezaJuridica_4'
          AND coalesce(nullif(btrim(v_especificas ->> 'naturezaJuridica_detalhe_naturezaJuridica_4'), ''), '') = ''
        )
      WHEN 'aceleradora' THEN
        coalesce(nullif(btrim(v_especificas ->> 'modeloAceleracao'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'duracaoAceleracao'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'startupsAceleradas'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'investimentoStartups'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'estagioStartups'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'relacionamentoInvestidores'), ''), '') = ''
        OR (
          v_especificas ->> 'modeloAceleracao' = 'modeloAceleracao_4'
          AND coalesce(nullif(btrim(v_especificas ->> 'modeloAceleracao_detalhe_modeloAceleracao_4'), ''), '') = ''
        )
      WHEN 'parque_tecnologico' THEN
        coalesce(nullif(btrim(v_especificas ->> 'modeloGestaoParque'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'quantidadeInstalados'), ''), '') = ''
        OR v_especificas ->> 'tiposInstituicoes' IS NULL
        OR CASE
          WHEN jsonb_typeof(v_especificas -> 'tiposInstituicoes') = 'array'
            THEN jsonb_array_length(v_especificas -> 'tiposInstituicoes') = 0
          ELSE true
        END
        OR v_especificas ->> 'infraestruturaCompartilhada' IS NULL
        OR (
          v_especificas ->> 'infraestruturaCompartilhada' = 'true'
          AND coalesce(nullif(btrim(v_especificas ->> 'infraestruturaCompartilhada_opcao'), ''), '') = ''
        )
        OR coalesce(nullif(btrim(v_especificas ->> 'incentivosFiscais'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'governancaParque'), ''), '') = ''
        OR (
          v_especificas ->> 'incentivosFiscais' = 'incentivosFiscais_0'
          AND coalesce(nullif(btrim(v_especificas ->> 'incentivosFiscais_detalhe_incentivosFiscais_0'), ''), '') = ''
        )
      WHEN 'hub_inovacao' THEN
        coalesce(nullif(btrim(v_especificas ->> 'naturezaHub'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'modeloOperacaoHub'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'quantidadeMembrosHub'), ''), '') = ''
        OR v_especificas ->> 'atividadesHub' IS NULL
        OR CASE
          WHEN jsonb_typeof(v_especificas -> 'atividadesHub') = 'array'
            THEN jsonb_array_length(v_especificas -> 'atividadesHub') = 0
          ELSE true
        END
        OR coalesce(nullif(btrim(v_especificas ->> 'atuacaoEmRedeHub'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'perfilPublicoHub'), ''), '') = ''
      WHEN 'nit' THEN
        coalesce(nullif(btrim(v_especificas ->> 'constituicaoNit'), ''), '') = ''
        OR coalesce(nullif(btrim(v_especificas ->> 'instituicaoNit'), ''), '') = ''
        OR v_especificas ->> 'competenciasNit' IS NULL
        OR CASE
          WHEN jsonb_typeof(v_especificas -> 'competenciasNit') = 'array'
            THEN jsonb_array_length(v_especificas -> 'competenciasNit') = 0
          ELSE true
        END
        OR coalesce(nullif(btrim(v_especificas ->> 'participacaoRedesNit'), ''), '') = ''
        OR (
          v_especificas ->> 'participacaoRedesNit' = 'participacaoRedesNit_0'
          AND coalesce(nullif(btrim(v_especificas ->> 'participacaoRedesNit_detalhe_participacaoRedesNit_0'), ''), '') = ''
        )
      ELSE false
    END THEN
      RAISE EXCEPTION 'Preencha as perguntas obrigatórias do tipo de ambiente selecionado.';
    END IF;
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.mapeamentos_ambientes
      (conector_id, nucleo_id, nome, municipio, tipo)
    VALUES (
      v_user_id, v_nucleo_id, nullif(btrim(p_nome), ''),
      nullif(btrim(p_municipio), ''), p_tipo
    )
    RETURNING id INTO v_id;
  ELSE
    SELECT id, status INTO v_id, v_status
    FROM public.mapeamentos_ambientes
    WHERE id = p_id AND conector_id = v_user_id
    FOR UPDATE;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Rascunho não encontrado ou sem permissão para alterá-lo.';
    END IF;

    IF v_status NOT IN ('rascunho', 'ajustes_solicitados') THEN
      RAISE EXCEPTION 'Somente rascunhos ou cadastros com ajustes solicitados podem ser alterados.';
    END IF;

    UPDATE public.mapeamentos_ambientes
    SET nome = nullif(btrim(p_nome), ''),
        municipio = nullif(btrim(p_municipio), ''),
        tipo = p_tipo,
        nucleo_id = v_nucleo_id,
        status = CASE WHEN p_enviar THEN 'em_validacao' ELSE 'rascunho' END,
        updated_at = now(),
        submitted_at = CASE WHEN p_enviar THEN now() ELSE NULL END
    WHERE id = v_id;
  END IF;

  SELECT id INTO v_duplicado
  FROM public.mapeamentos_ambientes
  WHERE id <> v_id
    AND nome IS NOT NULL
    AND municipio IS NOT NULL
    AND tipo = p_tipo
    AND lower(btrim(nome)) = lower(btrim(coalesce(p_nome, '')))
    AND lower(btrim(municipio)) = lower(btrim(coalesce(p_municipio, '')))
    AND status <> 'ajustes_solicitados'
  ORDER BY created_at
  LIMIT 1;

  SELECT EXISTS (
    SELECT 1
    FROM public.atividades_conectores
    WHERE (missao_id = 'exp-ambiente' OR 'exp-ambiente' = ANY(missoes_relacionadas))
      AND lower(btrim(titulo)) = lower(btrim(coalesce(p_nome, '')))
      AND lower(btrim(municipio)) = lower(btrim(coalesce(p_municipio, '')))
  ) INTO v_duplicado_legado;

  SELECT coalesce(max(versao), 0) + 1 INTO v_versao
  FROM public.respostas_mapeamento_ambiente
  WHERE mapeamento_id = v_id;

  INSERT INTO public.respostas_mapeamento_ambiente (mapeamento_id, versao, respostas)
  VALUES (v_id, v_versao, p_respostas);

  UPDATE public.mapeamentos_ambientes
  SET versao_atual = v_versao,
      possivel_duplicado = v_duplicado IS NOT NULL OR v_duplicado_legado,
      possivel_duplicado_de = v_duplicado,
      status = CASE WHEN p_enviar THEN 'em_validacao' ELSE 'rascunho' END,
      updated_at = now(),
      submitted_at = CASE WHEN p_enviar THEN now() ELSE NULL END
  WHERE id = v_id;

  RETURN v_id;
END;
$$;

DROP POLICY IF EXISTS "Owners and authorized reviewers can read environment mappings" ON public.mapeamentos_ambientes;
DROP POLICY IF EXISTS "Owners and authorized reviewers can read mapping answers" ON public.respostas_mapeamento_ambiente;
DROP POLICY IF EXISTS "Owners and authorized reviewers can read mapping reviews" ON public.revisoes_mapeamento_ambiente;
DROP POLICY IF EXISTS "Global test connector can read mapping evidence" ON public.evidencias_fotograficas;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mapeamentos_ambientes' AND policyname = 'Owners and coordinators can read environment mappings') THEN
    EXECUTE $policy$
      CREATE POLICY "Owners and coordinators can read environment mappings"
      ON public.mapeamentos_ambientes FOR SELECT TO authenticated
      USING (conector_id = (SELECT auth.uid())
        OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
        OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR'))
    $policy$;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'respostas_mapeamento_ambiente' AND policyname = 'Owners and coordinators can read mapping answers') THEN
    EXECUTE $policy$
      CREATE POLICY "Owners and coordinators can read mapping answers"
      ON public.respostas_mapeamento_ambiente FOR SELECT TO authenticated
      USING (EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m WHERE m.id = mapeamento_id
        AND (m.conector_id = (SELECT auth.uid())
          OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
          OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR')))
    $policy$;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'revisoes_mapeamento_ambiente' AND policyname = 'Owners and coordinators can read mapping reviews') THEN
    EXECUTE $policy$
      CREATE POLICY "Owners and coordinators can read mapping reviews"
      ON public.revisoes_mapeamento_ambiente FOR SELECT TO authenticated
      USING (EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m WHERE m.id = mapeamento_id
        AND (m.conector_id = (SELECT auth.uid())
          OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
          OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR')))
    $policy$;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.listar_ambientes_mapeamento_global()
RETURNS TABLE (
  id uuid,
  nucleo_id text,
  nucleo_nome text,
  nome text,
  municipio text,
  tipo public.tipo_ambiente_mapeado,
  status text,
  proprio boolean,
  versao_atual integer,
  possivel_duplicado boolean,
  updated_at timestamptz,
  submitted_at timestamptz,
  approved_at timestamptz,
  evidencias_ids uuid[]
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_global_test_connector() THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Acesso restrito ao Conector global de teste.';
  END IF;

  RETURN QUERY
  SELECT
    m.id,
    m.nucleo_id,
    n.nome AS nucleo_nome,
    m.nome,
    m.municipio,
    m.tipo,
    CASE WHEN m.conector_id = auth.uid() THEN m.status ELSE NULL END,
    m.conector_id = auth.uid(),
    CASE WHEN m.conector_id = auth.uid() THEN m.versao_atual ELSE NULL END,
    CASE WHEN m.conector_id = auth.uid() THEN m.possivel_duplicado ELSE false END,
    CASE WHEN m.conector_id = auth.uid() THEN m.updated_at ELSE NULL END,
    CASE WHEN m.conector_id = auth.uid() THEN m.submitted_at ELSE NULL END,
    CASE WHEN m.conector_id = auth.uid() THEN m.approved_at ELSE NULL END,
    CASE WHEN m.conector_id = auth.uid() THEN coalesce(m.evidencias_ids, '{}'::uuid[]) ELSE '{}'::uuid[] END
  FROM public.mapeamentos_ambientes AS m
  JOIN public.nucleos_territoriais AS n ON n.id = m.nucleo_id
  WHERE m.status <> 'rascunho' OR m.conector_id = auth.uid()
  ORDER BY n.nome, m.nome, m.municipio;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_ambientes_mapeamento_global() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.listar_ambientes_mapeamento_global() TO authenticated;

CREATE OR REPLACE FUNCTION public.salvar_mapeamento_ambiente_teste_global(
  p_id uuid, p_nome text, p_municipio text, p_tipo public.tipo_ambiente_mapeado,
  p_respostas jsonb, p_forma public.forma_realizacao_atividade, p_participante uuid,
  p_enviar boolean, p_evidencias uuid[], p_chave_cadastro uuid, p_chave_operacao uuid,
  p_nucleo_id text
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_global_test_connector() THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Somente a conta Conector autorizada para teste pode escolher o Núcleo.';
  END IF;
  IF p_nucleo_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.nucleos_territoriais WHERE id = p_nucleo_id) THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Selecione um Núcleo Territorial válido.';
  END IF;
  PERFORM set_config('rota.mapeamento_nucleo_id', p_nucleo_id, true);
  v_id := public.salvar_mapeamento_ambiente(
    p_id, p_nome, p_municipio, p_tipo, p_respostas, p_forma, p_participante,
    p_enviar, p_evidencias, p_chave_cadastro, p_chave_operacao
  );
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente_teste_global(
  uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid,text
) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente_teste_global(
  uuid,text,text,public.tipo_ambiente_mapeado,jsonb,public.forma_realizacao_atividade,uuid,boolean,uuid[],uuid,uuid,text
) TO authenticated;
COMMIT;

