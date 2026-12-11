BEGIN;

CREATE TYPE public.tipo_ambiente_mapeado AS ENUM (
  'incubadora',
  'aceleradora',
  'parque_tecnologico',
  'hub_inovacao',
  'nit',
  'outro'
);

CREATE TABLE public.mapeamentos_ambientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conector_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  nucleo_id text NOT NULL REFERENCES public.nucleos_territoriais(id),
  nome text,
  municipio text,
  tipo public.tipo_ambiente_mapeado,
  status text NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'em_validacao', 'ajustes_solicitados', 'aprovado')),
  versao_atual integer NOT NULL DEFAULT 0 CHECK (versao_atual >= 0),
  possivel_duplicado boolean NOT NULL DEFAULT false,
  possivel_duplicado_de uuid REFERENCES public.mapeamentos_ambientes(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  approved_at timestamptz,
  CHECK (status = 'rascunho' OR (nome IS NOT NULL AND municipio IS NOT NULL AND tipo IS NOT NULL))
);

CREATE TABLE public.respostas_mapeamento_ambiente (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mapeamento_id uuid NOT NULL REFERENCES public.mapeamentos_ambientes(id) ON DELETE RESTRICT,
  versao integer NOT NULL CHECK (versao > 0),
  respostas jsonb NOT NULL CHECK (jsonb_typeof(respostas) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mapeamento_id, versao)
);

CREATE TABLE public.revisoes_mapeamento_ambiente (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mapeamento_id uuid NOT NULL REFERENCES public.mapeamentos_ambientes(id) ON DELETE RESTRICT,
  revisor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  decisao text NOT NULL CHECK (decisao IN ('aprovado', 'ajustes_solicitados')),
  comentario text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pontuacoes_missoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  nucleo_id text NOT NULL REFERENCES public.nucleos_territoriais(id),
  missao_id text NOT NULL,
  referencia_tipo text NOT NULL,
  referencia_id uuid NOT NULL,
  pontos integer NOT NULL CHECK (pontos > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (missao_id, referencia_tipo, referencia_id)
);

CREATE INDEX mapeamentos_ambientes_conector_updated_idx
  ON public.mapeamentos_ambientes (conector_id, updated_at DESC);
CREATE INDEX mapeamentos_ambientes_status_created_idx
  ON public.mapeamentos_ambientes (status, created_at);
CREATE INDEX respostas_mapeamento_ambiente_latest_idx
  ON public.respostas_mapeamento_ambiente (mapeamento_id, versao DESC);
CREATE INDEX revisoes_mapeamento_ambiente_history_idx
  ON public.revisoes_mapeamento_ambiente (mapeamento_id, created_at DESC);
CREATE INDEX pontuacoes_missoes_user_idx
  ON public.pontuacoes_missoes (user_id, created_at DESC);

ALTER TABLE public.mapeamentos_ambientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.respostas_mapeamento_ambiente ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revisoes_mapeamento_ambiente ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pontuacoes_missoes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.mapeamentos_ambientes, public.respostas_mapeamento_ambiente,
  public.revisoes_mapeamento_ambiente, public.pontuacoes_missoes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.mapeamentos_ambientes, public.respostas_mapeamento_ambiente,
  public.revisoes_mapeamento_ambiente, public.pontuacoes_missoes TO authenticated;
GRANT ALL ON public.mapeamentos_ambientes, public.respostas_mapeamento_ambiente,
  public.revisoes_mapeamento_ambiente, public.pontuacoes_missoes TO service_role;

CREATE POLICY "Owners and coordinators can read environment mappings"
ON public.mapeamentos_ambientes FOR SELECT TO authenticated
USING (
  conector_id = (SELECT auth.uid())
  OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
  OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR')
);

CREATE POLICY "Owners and coordinators can read mapping answers"
ON public.respostas_mapeamento_ambiente FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.mapeamentos_ambientes AS m
    WHERE m.id = mapeamento_id
      AND (
        m.conector_id = (SELECT auth.uid())
        OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
        OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR')
      )
  )
);

CREATE POLICY "Owners and coordinators can read mapping reviews"
ON public.revisoes_mapeamento_ambiente FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.mapeamentos_ambientes AS m
    WHERE m.id = mapeamento_id
      AND (
        m.conector_id = (SELECT auth.uid())
        OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
        OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR')
      )
  )
);

CREATE POLICY "Users and coordinators can read mission points"
ON public.pontuacoes_missoes FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
  OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR')
);

CREATE OR REPLACE FUNCTION public.salvar_mapeamento_ambiente(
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

  SELECT nucleo_id INTO v_nucleo_id
  FROM public.perfis
  WHERE user_id = v_user_id AND ativo = true;

  IF v_nucleo_id IS NULL THEN
    RAISE EXCEPTION 'O perfil ativo precisa estar vinculado a um Núcleo Territorial.';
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

REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente(
  uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente(
  uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean
) TO authenticated;

CREATE OR REPLACE FUNCTION public.revisar_mapeamento_ambiente(
  p_id uuid,
  p_revisor_id uuid,
  p_aprovar boolean,
  p_comentario text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_mapeamento public.mapeamentos_ambientes%ROWTYPE;
  v_decisao text;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'A revisão deve ser realizada pelo fluxo administrativo do servidor.';
  END IF;

  IF p_revisor_id IS NULL
    OR (
      NOT private.has_role(p_revisor_id, 'COORDENACAO')
      AND NOT private.has_role(p_revisor_id, 'ADMINISTRADOR')
    ) THEN
    RAISE EXCEPTION 'A revisão exige papel de Coordenação ou Administrador.';
  END IF;

  IF NOT p_aprovar AND coalesce(nullif(btrim(p_comentario), ''), '') = '' THEN
    RAISE EXCEPTION 'Informe os ajustes solicitados ao Conector.';
  END IF;

  SELECT * INTO v_mapeamento
  FROM public.mapeamentos_ambientes
  WHERE id = p_id
  FOR UPDATE;

  IF v_mapeamento.id IS NULL OR v_mapeamento.status <> 'em_validacao' THEN
    RAISE EXCEPTION 'O mapeamento não está aguardando revisão.';
  END IF;

  v_decisao := CASE WHEN p_aprovar THEN 'aprovado' ELSE 'ajustes_solicitados' END;

  INSERT INTO public.revisoes_mapeamento_ambiente
    (mapeamento_id, revisor_id, decisao, comentario)
  VALUES (p_id, p_revisor_id, v_decisao, coalesce(btrim(p_comentario), ''));

  UPDATE public.mapeamentos_ambientes
  SET status = v_decisao,
      updated_at = now(),
      approved_at = CASE WHEN p_aprovar THEN now() ELSE NULL END
  WHERE id = p_id;

  IF p_aprovar THEN
    INSERT INTO public.pontuacoes_missoes
      (user_id, nucleo_id, missao_id, referencia_tipo, referencia_id, pontos)
    VALUES (
      v_mapeamento.conector_id, v_mapeamento.nucleo_id, 'exp-ambiente',
      'mapeamento_ambiente', v_mapeamento.id, 50
    )
    ON CONFLICT (missao_id, referencia_tipo, referencia_id) DO NOTHING;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.revisar_mapeamento_ambiente(uuid, uuid, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revisar_mapeamento_ambiente(uuid, uuid, boolean, text) TO service_role;

COMMIT;
