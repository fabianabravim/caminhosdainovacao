BEGIN;

CREATE OR REPLACE FUNCTION private.validar_campos_obrigatorios_atividade()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_fotos integer;
BEGIN
  IF btrim(coalesce(NEW.observacoes, '')) = '' THEN
    RAISE EXCEPTION 'Preencha Observações Finais (Caderno de Campo) antes de salvar o registro.';
  END IF;
  IF coalesce(cardinality(NEW.evidencias_ids), 0) < 1 THEN
    RAISE EXCEPTION 'Anexe pelo menos uma evidência fotográfica antes de salvar o registro.';
  END IF;
  SELECT count(*) INTO v_fotos
  FROM public.evidencias_fotograficas AS e
  WHERE e.id = ANY(NEW.evidencias_ids)
    AND e.autor_id = NEW.conector_id
    AND e.pronta
    AND (e.atividade_id IS NULL OR e.atividade_id = NEW.id)
    AND e.mapeamento_id IS NULL
    AND e.suporte_id IS NULL;
  IF v_fotos <> cardinality(NEW.evidencias_ids) THEN
    RAISE EXCEPTION 'Confira as evidências fotográficas antes de salvar o registro.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER validar_campos_obrigatorios_atividade
BEFORE INSERT OR UPDATE OF observacoes, evidencias_ids
ON public.atividades_conectores
FOR EACH ROW
EXECUTE FUNCTION private.validar_campos_obrigatorios_atividade();

CREATE OR REPLACE FUNCTION private.validar_campos_obrigatorios_mapeamento_ambiente()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_fotos integer;
BEGIN
  IF jsonb_typeof(NEW.respostas -> 'observacoes') IS DISTINCT FROM 'string'
    OR btrim(coalesce(NEW.respostas ->> 'observacoes', '')) = '' THEN
    RAISE EXCEPTION 'Preencha Observações Finais (Caderno de Campo) antes de salvar o cadastro.';
  END IF;
  SELECT count(*) INTO v_fotos
  FROM public.evidencias_fotograficas AS e
  WHERE e.mapeamento_id = NEW.mapeamento_id AND e.pronta;
  IF v_fotos < 1 THEN
    RAISE EXCEPTION 'Anexe pelo menos uma evidência fotográfica antes de salvar o cadastro.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER validar_campos_obrigatorios_mapeamento_ambiente
AFTER INSERT ON public.respostas_mapeamento_ambiente
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION private.validar_campos_obrigatorios_mapeamento_ambiente();

CREATE OR REPLACE FUNCTION private.validar_catalogo_suporte(
  p_tipo public.tipo_suporte_mapeado, p_respostas jsonb, p_versao integer, p_enviar boolean
)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  v_catalogo constant jsonb := $catalogo${"geral":[{"id":"objetivo","campos":1},{"id":"publicoAlvo","max":7,"opcoes":[false,false,false,false,false,false,true]}],"tipos":{"lei":[{"id":"numeroAno","campos":1},{"id":"abrangencia","max":1,"opcoes":[false,false,false]},{"id":"instrumentos","max":6,"opcoes":[false,false,false,false,false,true]}],"programa":[{"id":"nome","campos":1},{"id":"gestao","campos":1},{"id":"anoInicio","campos":1},{"id":"politica","max":1,"opcoes":[true,false,false]},{"id":"linhasAcao","max":6,"opcoes":[false,false,false,false,false,true]},{"id":"avaliacao","max":1,"opcoes":[false,false,false,false]},{"id":"encerramento","max":1,"opcoes":[false,false,false]}],"edital":[{"id":"nomeNumero","campos":1},{"id":"financiadora","campos":1},{"id":"valor","campos":1},{"id":"modalidade","max":1,"opcoes":[false,false,false,false,true]},{"id":"propostas","campos":2},{"id":"perfilAprovados","max":1,"opcoes":[false,false,false,false,true]}],"orgao":[{"id":"nomeSigla","campos":1},{"id":"natureza","max":1,"opcoes":[false,false,false,true]},{"id":"anoCriacao","campos":1},{"id":"hierarquia","max":1,"opcoes":[false,false,false,true]},{"id":"competencias","max":6,"opcoes":[false,false,false,false,false,true]},{"id":"conselho","max":1,"opcoes":[false,false,false]}],"evento":[{"id":"nome","campos":1},{"id":"periodicidade","max":1,"opcoes":[false,false,false,true]},{"id":"financiamento","max":1,"opcoes":[false,false,false,false,true]},{"id":"publicoEvento","max":5,"opcoes":[false,false,false,false,true]}],"pesquisa":[{"id":"tituloTema","campos":1},{"id":"instituicao","campos":1},{"id":"grupo","max":1,"opcoes":[false,false,false]},{"id":"financiamento","max":1,"opcoes":[true,false,false,true]},{"id":"produto","max":1,"opcoes":[true,false,false]},{"id":"producao","max":1,"opcoes":[true,false,false]}],"outros":[{"id":"tipo","campos":1},{"id":"objetivo","campos":1},{"id":"responsavel","campos":1},{"id":"ano","campos":1},{"id":"resultados","campos":1}]}}$catalogo$::jsonb;
  v_grupo text; v_entrada jsonb; v_regras jsonb; v_regra jsonb; v_id text; v_valor jsonb;
  v_opcao jsonb; v_indice integer; v_indices integer[]; v_complemento text;
BEGIN
  IF p_versao IS DISTINCT FROM 1 OR jsonb_typeof(p_respostas) IS DISTINCT FROM 'object'
    OR EXISTS (SELECT 1 FROM jsonb_object_keys(p_respostas) k WHERE k NOT IN ('identificacao','especificas','cadernoCampo')) THEN
    RAISE EXCEPTION 'Confira a versão e as respostas do questionário.';
  END IF;
  IF jsonb_typeof(p_respostas -> 'cadernoCampo') IS DISTINCT FROM 'string'
    OR nullif(btrim(p_respostas ->> 'cadernoCampo'), '') IS NULL OR length(p_respostas ->> 'cadernoCampo') > 10000 THEN
    RAISE EXCEPTION 'Preencha Observações Finais (Caderno de Campo) antes de salvar o cadastro.';
  END IF;
  FOREACH v_grupo IN ARRAY ARRAY['identificacao','especificas'] LOOP
    v_entrada := p_respostas -> v_grupo;
    v_regras := CASE WHEN v_grupo = 'identificacao' THEN v_catalogo -> 'geral'
      ELSE coalesce(v_catalogo -> 'tipos' -> p_tipo::text,'[]'::jsonb) END;
    IF jsonb_typeof(v_entrada) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Confira as respostas do questionário.';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_object_keys(v_entrada) k
       WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_regras) r WHERE r ->> 'id' = k)) THEN
      RAISE EXCEPTION 'Existem respostas de outro tipo de suporte.';
    END IF;
    FOR v_regra IN SELECT value FROM jsonb_array_elements(v_regras) LOOP
      v_id := v_regra ->> 'id'; v_valor := v_entrada -> v_id;
      IF v_valor IS NULL THEN
        IF p_enviar THEN RAISE EXCEPTION 'Preencha todas as perguntas do instrumento.'; END IF;
        CONTINUE;
      END IF;
      IF jsonb_typeof(v_valor) <> 'array' THEN RAISE EXCEPTION 'Confira o formato de uma resposta.'; END IF;
      IF v_regra ? 'campos' THEN
        IF jsonb_array_length(v_valor) <> (v_regra ->> 'campos')::integer OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(v_valor) v WHERE jsonb_typeof(v) <> 'string'
          OR length(v #>> '{}') > 4000 OR (p_enviar AND btrim(v #>> '{}') = '')
        ) THEN RAISE EXCEPTION 'Confira os campos de texto do questionário.'; END IF;
      ELSE
        IF jsonb_array_length(v_valor) > (v_regra ->> 'max')::integer OR (p_enviar AND v_valor = '[]') THEN
          RAISE EXCEPTION 'Confira a quantidade de alternativas selecionadas.';
        END IF;
        v_indices := '{}'::integer[];
        FOR v_opcao IN SELECT value FROM jsonb_array_elements(v_valor) LOOP
          IF jsonb_typeof(v_opcao) <> 'object' OR jsonb_typeof(v_opcao -> 'indice') IS DISTINCT FROM 'number'
             OR jsonb_typeof(v_opcao -> 'complemento') IS DISTINCT FROM 'string'
             OR (v_opcao ->> 'indice') !~ '^[0-9]{1,2}$' THEN
            RAISE EXCEPTION 'Confira as alternativas selecionadas.';
          END IF;
          IF EXISTS (SELECT 1 FROM jsonb_object_keys(v_opcao) k WHERE k NOT IN ('indice','complemento')) THEN
            RAISE EXCEPTION 'Confira o formato das alternativas.';
          END IF;
          v_indice := (v_opcao ->> 'indice')::integer;
          v_complemento := btrim(v_opcao ->> 'complemento');
          IF v_indice >= jsonb_array_length(v_regra -> 'opcoes') OR v_indice = ANY(v_indices)
            OR length(v_complemento) > 4000
            OR ((v_regra -> 'opcoes' ->> v_indice)::boolean AND p_enviar AND v_complemento = '')
            OR (NOT (v_regra -> 'opcoes' ->> v_indice)::boolean AND v_complemento <> '') THEN
            RAISE EXCEPTION 'Confira as alternativas e os campos de especificação.';
          END IF;
          v_indices := array_append(v_indices,v_indice);
        END LOOP;
      END IF;
    END LOOP;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION private.validar_campos_obrigatorios_mapeamento_suporte()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_fotos integer;
BEGIN
  IF jsonb_typeof(NEW.respostas -> 'cadernoCampo') IS DISTINCT FROM 'string'
    OR nullif(btrim(NEW.respostas ->> 'cadernoCampo'), '') IS NULL THEN
    RAISE EXCEPTION 'Preencha Observações Finais (Caderno de Campo) antes de salvar o cadastro.';
  END IF;
  SELECT count(*) INTO v_fotos
  FROM public.evidencias_fotograficas AS e
  WHERE e.suporte_id = NEW.suporte_id AND e.pronta;
  IF v_fotos < 1 THEN
    RAISE EXCEPTION 'Anexe pelo menos uma evidência fotográfica antes de salvar o cadastro.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE CONSTRAINT TRIGGER validar_campos_obrigatorios_mapeamento_suporte
AFTER INSERT ON public.respostas_mapeamento_suporte
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION private.validar_campos_obrigatorios_mapeamento_suporte();

COMMIT;
