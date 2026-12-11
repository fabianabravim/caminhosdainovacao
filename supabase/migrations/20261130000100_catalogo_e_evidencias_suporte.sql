BEGIN;
ALTER TABLE public.evidencias_fotograficas
  ADD COLUMN suporte_id uuid REFERENCES public.mapeamentos_suportes(id) ON DELETE RESTRICT,
  ADD CONSTRAINT evidencia_tem_um_cadastro CHECK (num_nonnulls(atividade_id,mapeamento_id,suporte_id) <= 1);
CREATE INDEX evidencias_suporte ON public.evidencias_fotograficas(suporte_id) WHERE suporte_id IS NOT NULL;

CREATE POLICY "Consultar fotos de suporte autorizado"
ON public.evidencias_fotograficas FOR SELECT TO authenticated
USING (pronta AND EXISTS (SELECT 1 FROM public.mapeamentos_suportes s WHERE s.id = suporte_id));
CREATE POLICY "Restringir fotos vinculadas ao suporte"
ON public.evidencias_fotograficas AS RESTRICTIVE FOR SELECT TO authenticated
USING (suporte_id IS NULL OR EXISTS (SELECT 1 FROM public.mapeamentos_suportes s WHERE s.id = suporte_id));

CREATE OR REPLACE FUNCTION public.listar_evidencias_fotograficas_expiradas()
RETURNS TABLE (id uuid, caminho text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  WITH expiradas AS (
    SELECT e.id FROM public.evidencias_fotograficas AS e
    WHERE e.atividade_id IS NULL AND e.mapeamento_id IS NULL AND e.suporte_id IS NULL
      AND e.criada_em < now() - interval '24 hours'
    ORDER BY e.criada_em LIMIT 50 FOR UPDATE SKIP LOCKED
  )
  UPDATE public.evidencias_fotograficas AS e SET pronta = false
  FROM expiradas WHERE e.id = expiradas.id RETURNING e.id, e.caminho;
$$;

CREATE OR REPLACE FUNCTION public.reservar_evidencia_fotografica(p_autor uuid, p_fonte text, p_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_existente public.evidencias_fotograficas%ROWTYPE;
  v_fonte text := btrim(coalesce(p_fonte, ''));
BEGIN
  IF p_autor IS NULL OR NOT private.has_role(p_autor, 'CONECTOR')
     OR NOT EXISTS (
       SELECT 1 FROM public.perfis WHERE user_id = p_autor AND ativo AND nucleo_id IS NOT NULL
     ) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Perfil sem permissão para enviar evidências.';
  END IF;
  IF p_id IS NULL THEN RAISE SQLSTATE 'PT400' USING MESSAGE = 'Chave da foto obrigatória.'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_autor::text, 271));
  SELECT * INTO v_existente FROM public.evidencias_fotograficas WHERE id = p_id;
  IF FOUND THEN
    IF v_existente.autor_id <> p_autor OR v_existente.fonte <> v_fonte THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'Chave da foto indisponível.';
    END IF;
    IF v_existente.atividade_id IS NULL AND v_existente.mapeamento_id IS NULL AND v_existente.suporte_id IS NULL
       AND v_existente.criada_em <= now() - interval '24 hours' THEN
      RAISE SQLSTATE 'PT410' USING MESSAGE = 'Reserva da foto expirada.';
    END IF;
    RETURN p_id;
  END IF;
  IF (SELECT count(*) FROM public.evidencias_fotograficas
      WHERE autor_id = p_autor AND criada_em > now() - interval '1 hour') >= 60
     OR (SELECT count(*) FROM public.evidencias_fotograficas WHERE autor_id = p_autor
      AND atividade_id IS NULL AND mapeamento_id IS NULL AND suporte_id IS NULL AND criada_em > now() - interval '24 hours') >= 30 THEN
    RAISE SQLSTATE 'PT429' USING MESSAGE = 'Limite temporário de uploads atingido.';
  END IF;
  INSERT INTO public.evidencias_fotograficas (id, autor_id, fonte)
  VALUES (p_id, p_autor, v_fonte);
  RETURN p_id;
EXCEPTION WHEN unique_violation THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE = 'Chave da foto indisponível.';
END;
$$;

CREATE OR REPLACE FUNCTION private.vincular_evidencias_fotograficas()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_atividade uuid;
  v_mapeamento uuid;
  v_fonte_obrigatoria boolean := true;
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
  IF coalesce(array_ndims(NEW.evidencias_ids), 1) <> 1
     OR v_total > 10 OR (NEW.status <> 'rascunho' AND v_total < 1) THEN
    RAISE EXCEPTION 'O cadastro finalizado deve conter de uma a dez fotos.';
  END IF;
  -- A ordem determinística evita impasses entre duas tentativas com as mesmas fotos.
  PERFORM 1 FROM public.evidencias_fotograficas
    WHERE id = ANY(NEW.evidencias_ids) OR atividade_id = v_atividade OR mapeamento_id = v_mapeamento
    ORDER BY id FOR UPDATE;
  SELECT count(*) INTO v_validas FROM public.evidencias_fotograficas AS e
  WHERE e.id = ANY(NEW.evidencias_ids) AND e.pronta AND e.autor_id = NEW.conector_id
    AND (NOT v_fonte_obrigatoria OR char_length(btrim(e.fonte)) > 0)
    AND (
      (e.atividade_id IS NOT NULL AND e.atividade_id = v_atividade)
      OR (e.mapeamento_id IS NOT NULL AND e.mapeamento_id = v_mapeamento)
      OR (e.atividade_id IS NULL AND e.mapeamento_id IS NULL AND e.suporte_id IS NULL AND e.criada_em > now() - interval '24 hours')
    );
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
-- Catalogo v1, espelhado de src/data/mapeamentoSuporte.ts e verificado em teste.
CREATE FUNCTION private.validar_catalogo_suporte(
  p_tipo public.tipo_suporte_mapeado,p_respostas jsonb,p_versao integer,p_enviar boolean
)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  v_catalogo constant jsonb := $catalogo${"geral":[{"id":"objetivo","campos":1},{"id":"publicoAlvo","max":7,"opcoes":[false,false,false,false,false,false,true]}],"tipos":{"lei":[{"id":"numeroAno","campos":1},{"id":"abrangencia","max":1,"opcoes":[false,false,false]},{"id":"instrumentos","max":6,"opcoes":[false,false,false,false,false,true]}],"programa":[{"id":"nome","campos":1},{"id":"gestao","campos":1},{"id":"anoInicio","campos":1},{"id":"politica","max":1,"opcoes":[true,false,false]},{"id":"linhasAcao","max":6,"opcoes":[false,false,false,false,false,true]},{"id":"avaliacao","max":1,"opcoes":[false,false,false,false]},{"id":"encerramento","max":1,"opcoes":[false,false,false]}],"edital":[{"id":"nomeNumero","campos":1},{"id":"financiadora","campos":1},{"id":"valor","campos":1},{"id":"modalidade","max":1,"opcoes":[false,false,false,false,true]},{"id":"propostas","campos":2},{"id":"perfilAprovados","max":1,"opcoes":[false,false,false,false,true]}],"orgao":[{"id":"nomeSigla","campos":1},{"id":"natureza","max":1,"opcoes":[false,false,false,true]},{"id":"anoCriacao","campos":1},{"id":"hierarquia","max":1,"opcoes":[false,false,false,true]},{"id":"competencias","max":6,"opcoes":[false,false,false,false,false,true]},{"id":"conselho","max":1,"opcoes":[false,false,false]}],"evento":[{"id":"nome","campos":1},{"id":"periodicidade","max":1,"opcoes":[false,false,false,true]},{"id":"financiamento","max":1,"opcoes":[false,false,false,false,true]},{"id":"publicoEvento","max":5,"opcoes":[false,false,false,false,true]}],"pesquisa":[{"id":"tituloTema","campos":1},{"id":"instituicao","campos":1},{"id":"grupo","max":1,"opcoes":[false,false,false]},{"id":"financiamento","max":1,"opcoes":[true,false,false,true]},{"id":"produto","max":1,"opcoes":[true,false,false]},{"id":"producao","max":1,"opcoes":[true,false,false]}],"outros":[{"id":"tipo","campos":1},{"id":"objetivo","campos":1},{"id":"responsavel","campos":1},{"id":"ano","campos":1},{"id":"resultados","campos":1}]}}$catalogo$::jsonb;
  v_grupo text; v_entrada jsonb; v_regras jsonb; v_regra jsonb; v_id text; v_valor jsonb;
  v_opcao jsonb; v_indice integer; v_indices integer[]; v_complemento text;
BEGIN
  IF p_versao IS DISTINCT FROM 1 OR jsonb_typeof(p_respostas) IS DISTINCT FROM 'object'
    OR EXISTS (SELECT 1 FROM jsonb_object_keys(p_respostas) k WHERE k NOT IN ('identificacao','especificas')) THEN
    RAISE EXCEPTION 'Confira a vers?o e as respostas do question?rio.';
  END IF;
  FOREACH v_grupo IN ARRAY ARRAY['identificacao','especificas'] LOOP
    v_entrada := p_respostas -> v_grupo;
    v_regras := CASE WHEN v_grupo = 'identificacao' THEN v_catalogo -> 'geral'
      ELSE coalesce(v_catalogo -> 'tipos' -> p_tipo::text,'[]'::jsonb) END;
    IF jsonb_typeof(v_entrada) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Confira as respostas do question?rio.';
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
        ) THEN RAISE EXCEPTION 'Confira os campos de texto do question?rio.'; END IF;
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
            RAISE EXCEPTION 'Confira as alternativas e os campos de especifica??o.';
          END IF;
          v_indices := array_append(v_indices,v_indice);
        END LOOP;
      END IF;
    END LOOP;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION private.validar_catalogo_suporte(public.tipo_suporte_mapeado,jsonb,integer,boolean)
  FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
