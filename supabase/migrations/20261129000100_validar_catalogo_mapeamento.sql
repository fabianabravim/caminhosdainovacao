-- Catálogo de Mapeamento de ambientes v1. Os IDs correspondem a src/data/mapeamentoAmbiente.ts.
ALTER FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean)
  SET SCHEMA private;
REVOKE ALL ON FUNCTION private.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.salvar_mapeamento_ambiente(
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
  catalogo constant jsonb := $catalogo${
    "incubadora": [
      {"id":"naturezaJuridica","tipo":"unica","opcoes":["naturezaJuridica_0","naturezaJuridica_1","naturezaJuridica_2","naturezaJuridica_3","naturezaJuridica_4"],"complementos":["naturezaJuridica_4"]},
      {"id":"vinculoInstitucional","tipo":"simNaoDetalhe"},
      {"id":"modeloIncubacao","tipo":"unica","opcoes":["modeloIncubacao_0","modeloIncubacao_1","modeloIncubacao_2","modeloIncubacao_3","modeloIncubacao_4"]},
      {"id":"empresasIncubadas","tipo":"texto","opcional":true},
      {"id":"setoresIncubadas","tipo":"texto"},
      {"id":"processoSelecao","tipo":"unica","opcoes":["processoSelecao_0","processoSelecao_1","processoSelecao_2","processoSelecao_3"],"complementos":["processoSelecao_0"]},
      {"id":"avaliacaoResultados","tipo":"unica","opcoes":["avaliacaoResultados_0","avaliacaoResultados_1","avaliacaoResultados_2","avaliacaoResultados_3"]}
    ],
    "aceleradora": [
      {"id":"modeloAceleracao","tipo":"unica","opcoes":["modeloAceleracao_0","modeloAceleracao_1","modeloAceleracao_2","modeloAceleracao_3","modeloAceleracao_4"],"complementos":["modeloAceleracao_4"]},
      {"id":"duracaoAceleracao","tipo":"texto"},
      {"id":"investimentoStartups","tipo":"unica","opcoes":["investimentoStartups_0","investimentoStartups_1","investimentoStartups_2","investimentoStartups_3","investimentoStartups_4"]},
      {"id":"startupsAceleradas","tipo":"texto"},
      {"id":"estagioStartups","tipo":"unica","opcoes":["estagioStartups_0","estagioStartups_1","estagioStartups_2","estagioStartups_3","estagioStartups_4"]},
      {"id":"relacionamentoInvestidores","tipo":"unica","opcoes":["relacionamentoInvestidores_0","relacionamentoInvestidores_1","relacionamentoInvestidores_2","relacionamentoInvestidores_3"]}
    ],
    "parque_tecnologico": [
      {"id":"modeloGestaoParque","tipo":"unica","opcoes":["modeloGestaoParque_0","modeloGestaoParque_1","modeloGestaoParque_2","modeloGestaoParque_3","modeloGestaoParque_4"],"complementos":["modeloGestaoParque_4"]},
      {"id":"quantidadeInstalados","tipo":"numero"},
      {"id":"tiposInstituicoes","tipo":"multipla","opcoes":["tiposInstituicoes_0","tiposInstituicoes_1","tiposInstituicoes_2","tiposInstituicoes_3","tiposInstituicoes_4","tiposInstituicoes_5","tiposInstituicoes_6"],"complementos":["tiposInstituicoes_6"]},
      {"id":"infraestruturaCompartilhada","tipo":"simNaoEscolha","opcoes":["infraestruturaCompartilhada_0","infraestruturaCompartilhada_1","infraestruturaCompartilhada_2","infraestruturaCompartilhada_3","infraestruturaCompartilhada_4"],"complementos":["infraestruturaCompartilhada_4"]},
      {"id":"incentivosFiscais","tipo":"unica","opcoes":["incentivosFiscais_0","incentivosFiscais_1","incentivosFiscais_2"],"complementos":["incentivosFiscais_0"]},
      {"id":"governancaParque","tipo":"unica","opcoes":["governancaParque_0","governancaParque_1","governancaParque_2","governancaParque_3"]}
    ],
    "hub_inovacao": [
      {"id":"naturezaHub","tipo":"unica","opcoes":["naturezaHub_0","naturezaHub_1","naturezaHub_2","naturezaHub_3","naturezaHub_4","naturezaHub_5"],"complementos":["naturezaHub_5"]},
      {"id":"modeloOperacaoHub","tipo":"unica","opcoes":["modeloOperacaoHub_0","modeloOperacaoHub_1","modeloOperacaoHub_2","modeloOperacaoHub_3","modeloOperacaoHub_4","modeloOperacaoHub_5"],"complementos":["modeloOperacaoHub_5"]},
      {"id":"quantidadeMembrosHub","tipo":"numero"},
      {"id":"atividadesHub","tipo":"multipla","opcoes":["atividadesHub_0","atividadesHub_1","atividadesHub_2","atividadesHub_3","atividadesHub_4","atividadesHub_5"],"complementos":["atividadesHub_5"]},
      {"id":"atuacaoEmRedeHub","tipo":"unica","opcoes":["atuacaoEmRedeHub_0","atuacaoEmRedeHub_1","atuacaoEmRedeHub_2","atuacaoEmRedeHub_3"]},
      {"id":"perfilPublicoHub","tipo":"unica","opcoes":["perfilPublicoHub_0","perfilPublicoHub_1","perfilPublicoHub_2","perfilPublicoHub_3","perfilPublicoHub_4","perfilPublicoHub_5"],"complementos":["perfilPublicoHub_5"]}
    ],
    "nit": [
      {"id":"constituicaoNit","tipo":"unica","opcoes":["constituicaoNit_0","constituicaoNit_1","constituicaoNit_2","constituicaoNit_3"]},
      {"id":"instituicaoNit","tipo":"unica","opcoes":["instituicaoNit_0","instituicaoNit_1","instituicaoNit_2","instituicaoNit_3","instituicaoNit_4"],"complementos":["instituicaoNit_4"]},
      {"id":"competenciasNit","tipo":"multipla","opcoes":["competenciasNit_0","competenciasNit_1","competenciasNit_2","competenciasNit_3","competenciasNit_4","competenciasNit_5"],"complementos":["competenciasNit_5"]},
      {"id":"participacaoRedesNit","tipo":"unica","opcoes":["participacaoRedesNit_0","participacaoRedesNit_1","participacaoRedesNit_2"],"complementos":["participacaoRedesNit_0"]}
    ],
    "outro": [
      {"id":"tipoOutro","tipo":"texto","opcional":true},
      {"id":"objetivoFuncionamentoOutro","tipo":"texto","opcional":true},
      {"id":"responsavelOutro","tipo":"texto","opcional":true},
      {"id":"produtosServicosOutro","tipo":"texto","opcional":true},
      {"id":"resultadosOutro","tipo":"texto","opcional":true}
    ]
  }$catalogo$::jsonb;
  entrada jsonb := coalesce(p_respostas -> 'especificas', '{}'::jsonb);
  identificacao jsonb := coalesce(p_respostas -> 'identificacao', '{}'::jsonb);
  respostas jsonb := '{}'::jsonb;
  regras jsonb;
  regra jsonb;
  campo text;
  valor jsonb;
  modalidade text;
  complementos text[];
  complemento text;
  detalhe jsonb;
  opcoes jsonb;
  escolha jsonb;
  sem_informacao constant jsonb := '["Não sei informar", "Não se aplica"]';
BEGIN
  IF auth.uid() IS NULL OR NOT private.has_role(auth.uid(), 'CONECTOR') THEN
    RAISE EXCEPTION 'Somente Conectores autenticados podem cadastrar ambientes.';
  END IF;
  IF jsonb_typeof(p_respostas) IS DISTINCT FROM 'object'
     OR jsonb_typeof(entrada) IS DISTINCT FROM 'object'
     OR jsonb_typeof(identificacao) IS DISTINCT FROM 'object'
     OR (p_respostas ? 'observacoes' AND jsonb_typeof(p_respostas -> 'observacoes') <> 'string')
     OR (p_respostas ? 'versaoCatalogo' AND p_respostas -> 'versaoCatalogo' <> '1'::jsonb) THEN
    RAISE EXCEPTION 'Formato ou versão do questionário de mapeamento inválida.';
  END IF;
  SELECT coalesce(jsonb_object_agg(chave, dado), '{}'::jsonb) INTO identificacao
  FROM jsonb_each(identificacao) AS item(chave, dado)
  WHERE jsonb_typeof(dado) = 'string'
    AND (
      chave IN ('sigla', 'endereco', 'anoInicio', 'objetivo', 'publicoAlvo', 'mantenedor',
        'fontesFinanciamento', 'produtosServicos')
      OR (chave = 'tipoOutro' AND p_tipo = 'outro')
      OR (chave = 'publicoAlvoOutro' AND identificacao ->> 'publicoAlvo' = 'Outro:')
      OR (chave = 'fonteFinanciamentoOutra' AND identificacao ->> 'fontesFinanciamento' = 'Outra:')
      OR (chave = 'produtosServicosOutros' AND identificacao ->> 'produtosServicos' = 'Outros:')
    );
  regras := coalesce(catalogo -> p_tipo::text, '[]'::jsonb);
  FOR regra IN SELECT value FROM jsonb_array_elements(regras) LOOP
    campo := regra ->> 'id';
    modalidade := regra ->> 'tipo';
    opcoes := regra -> 'opcoes';
    valor := entrada -> campo;
    complementos := ARRAY[]::text[];
    IF valor IS NULL OR valor IN ('null'::jsonb, '""'::jsonb)
       OR (modalidade = 'multipla' AND valor = '[]'::jsonb) THEN
      IF p_enviar AND NOT coalesce((regra ->> 'opcional')::boolean, false) THEN
        RAISE EXCEPTION 'Preencha as perguntas obrigatórias do tipo de ambiente selecionado.';
      END IF;
      CONTINUE;
    END IF;
    IF NOT coalesce(CASE modalidade
      WHEN 'texto' THEN jsonb_typeof(valor) = 'string' AND btrim(valor #>> '{}') <> ''
      WHEN 'numero' THEN jsonb_typeof(valor) = 'string'
        AND ((valor #>> '{}') ~ '^[0-9]+$' OR sem_informacao @> jsonb_build_array(valor))
      WHEN 'unica' THEN jsonb_typeof(valor) = 'string' AND opcoes ? (valor #>> '{}')
      WHEN 'multipla' THEN CASE WHEN jsonb_typeof(valor) = 'array' THEN
        NOT EXISTS (
          SELECT 1 FROM jsonb_array_elements(valor) AS item(v)
          WHERE jsonb_typeof(v) <> 'string' OR NOT (opcoes ? (v #>> '{}'))
        ) AND (SELECT count(DISTINCT v) FROM jsonb_array_elements(valor) AS item(v)) = jsonb_array_length(valor)
        ELSE false END
      ELSE jsonb_typeof(valor) = 'boolean' OR sem_informacao @> jsonb_build_array(valor)
    END, false) THEN
      RAISE EXCEPTION 'Resposta inválida para a pergunta %.', campo;
    END IF;
    respostas := respostas || jsonb_build_object(campo, valor);

    IF modalidade = 'simNaoDetalhe' AND valor = 'true'::jsonb THEN
      complementos := ARRAY[campo || '_detalhe'];
    ELSIF modalidade = 'simNaoEscolha' AND valor = 'true'::jsonb THEN
      escolha := entrada -> (campo || '_opcao');
      IF escolha IS NULL OR escolha IN ('null'::jsonb, '""'::jsonb) THEN
        IF p_enviar THEN
          RAISE EXCEPTION 'Selecione uma opção para a pergunta %.', campo;
        END IF;
      ELSIF jsonb_typeof(escolha) <> 'string' OR NOT (opcoes ? (escolha #>> '{}')) THEN
        RAISE EXCEPTION 'Alternativa inválida para a pergunta %.', campo;
      ELSE
        respostas := respostas || jsonb_build_object(campo || '_opcao', escolha);
        IF (regra -> 'complementos') ? (escolha #>> '{}') THEN
          complementos := ARRAY[campo || '_detalhe'];
        END IF;
      END IF;
    ELSIF modalidade IN ('unica', 'multipla') AND regra ? 'complementos' THEN
      SELECT ARRAY(
        SELECT campo || '_detalhe_' || alternativa
        FROM jsonb_array_elements_text(regra -> 'complementos') AS item(alternativa)
        WHERE valor = to_jsonb(alternativa) OR (modalidade = 'multipla' AND valor ? alternativa)
      ) INTO complementos;
    END IF;

    FOREACH complemento IN ARRAY complementos LOOP
      detalhe := entrada -> complemento;
      IF detalhe IS NULL OR detalhe IN ('null'::jsonb, '""'::jsonb) THEN
        IF p_enviar THEN
          RAISE EXCEPTION 'Especifique a resposta para a pergunta %.', campo;
        END IF;
      ELSIF jsonb_typeof(detalhe) <> 'string' OR btrim(detalhe #>> '{}') = '' THEN
        RAISE EXCEPTION 'Especificação inválida para a pergunta %.', campo;
      ELSE
        respostas := respostas || jsonb_build_object(complemento, detalhe);
      END IF;
    END LOOP;
  END LOOP;

  RETURN private.salvar_mapeamento_ambiente(p_id, p_nome, p_municipio, p_tipo,
    jsonb_build_object(
      'identificacao', identificacao,
      'especificas', respostas,
      'observacoes', p_respostas -> 'observacoes',
      'versaoCatalogo', 1
    ), p_enviar);
END;
$$;

REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean)
  TO authenticated;
