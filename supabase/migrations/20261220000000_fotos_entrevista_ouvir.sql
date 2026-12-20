BEGIN;

-- Evidências fotográficas OPCIONAIS nas entrevistas do OUVIR.
-- Acrescenta um vínculo entre evidencias_fotograficas e entrevistas_ouvir, duas RPCs
-- (vincular e listar) e uma política de leitura para autor e Coordenação/Administração.
-- Não altera políticas, funções de gravação ou dados existentes de Ambientes, Suporte e
-- atividades; apenas faz com que a reserva e a limpeza de fotos soltas reconheçam o novo vínculo.
-- Participantes da entrevista NÃO leem as fotos (mesma regra das respostas).
-- Aplicar depois de 20261130000100_catalogo_e_evidencias_suporte.sql e das migrations do OUVIR.

-- Falha antes de alterar qualquer coisa se o banco não estiver no estado esperado.
DO $$
DECLARE
  v_reservar text;
  v_expiradas text;
BEGIN
  IF to_regclass('public.evidencias_fotograficas') IS NULL
     OR to_regclass('public.entrevistas_ouvir') IS NULL
     OR to_regprocedure('private.pode_acessar_entrevista_ouvir(uuid,text)') IS NULL
     OR to_regprocedure('public.reservar_evidencia_fotografica(uuid,text,uuid)') IS NULL
     OR to_regprocedure('public.listar_evidencias_fotograficas_expiradas()') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: aplique antes as migrations de evidências fotográficas e do OUVIR.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'evidencias_fotograficas' AND column_name = 'suporte_id') THEN
    RAISE EXCEPTION 'Dependência ausente: coluna evidencias_fotograficas.suporte_id (20261130000100).';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'evidencias_fotograficas' AND column_name = 'entrevista_ouvir_id') THEN
    RAISE EXCEPTION 'Esta migration já foi aplicada.';
  END IF;
  v_reservar := pg_get_functiondef('public.reservar_evidencia_fotografica(uuid,text,uuid)'::regprocedure);
  v_expiradas := pg_get_functiondef('public.listar_evidencias_fotograficas_expiradas()'::regprocedure);
  IF position('v_existente.suporte_id IS NULL' IN v_reservar) = 0
     OR position('AND suporte_id IS NULL AND criada_em' IN v_reservar) = 0
     OR position('e.suporte_id IS NULL' IN v_expiradas) = 0 THEN
    RAISE EXCEPTION 'As funções de reserva/expiração de fotos não têm o formato esperado; nada foi alterado. Envie as definições atuais para conferência.';
  END IF;
END;
$$;

ALTER TABLE public.evidencias_fotograficas
  ADD COLUMN entrevista_ouvir_id uuid REFERENCES public.entrevistas_ouvir(id) ON DELETE SET NULL,
  ADD CONSTRAINT evidencia_um_cadastro_com_ouvir
    CHECK (num_nonnulls(atividade_id, mapeamento_id, suporte_id, entrevista_ouvir_id) <= 1);
CREATE INDEX evidencias_entrevista_ouvir ON public.evidencias_fotograficas (entrevista_ouvir_id)
  WHERE entrevista_ouvir_id IS NOT NULL;

-- Fotos ligadas a uma entrevista deixam de ser "soltas": não expiram em 24 horas
-- e não contam para a cota de reservas pendentes.
CREATE OR REPLACE FUNCTION public.listar_evidencias_fotograficas_expiradas()
RETURNS TABLE (id uuid, caminho text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  WITH expiradas AS (
    SELECT e.id FROM public.evidencias_fotograficas AS e
    WHERE e.atividade_id IS NULL AND e.mapeamento_id IS NULL AND e.suporte_id IS NULL
      AND e.entrevista_ouvir_id IS NULL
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
       AND v_existente.entrevista_ouvir_id IS NULL
       AND v_existente.criada_em <= now() - interval '24 hours' THEN
      RAISE SQLSTATE 'PT410' USING MESSAGE = 'Reserva da foto expirada.';
    END IF;
    RETURN p_id;
  END IF;
  IF (SELECT count(*) FROM public.evidencias_fotograficas
      WHERE autor_id = p_autor AND criada_em > now() - interval '1 hour') >= 60
     OR (SELECT count(*) FROM public.evidencias_fotograficas WHERE autor_id = p_autor
      AND atividade_id IS NULL AND mapeamento_id IS NULL AND suporte_id IS NULL
      AND entrevista_ouvir_id IS NULL AND criada_em > now() - interval '24 hours') >= 30 THEN
    RAISE SQLSTATE 'PT429' USING MESSAGE = 'Limite temporário de uploads atingido.';
  END IF;
  INSERT INTO public.evidencias_fotograficas (id, autor_id, fonte)
  VALUES (p_id, p_autor, v_fonte);
  RETURN p_id;
EXCEPTION WHEN unique_violation THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE = 'Chave da foto indisponível.';
END;
$$;

-- Leitura: o autor (em qualquer situação) e a Coordenação/Administração (fora do rascunho),
-- com a mesma regra de acesso das respostas da entrevista. Participantes não entram.
CREATE POLICY "Consultar fotos de entrevista OUVIR autorizada"
ON public.evidencias_fotograficas FOR SELECT TO authenticated
USING (
  pronta
  AND entrevista_ouvir_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.entrevistas_ouvir AS e
    WHERE e.id = entrevista_ouvir_id
      AND private.pode_acessar_entrevista_ouvir(e.conector_id, e.nucleo_id)
      AND (e.conector_id = (SELECT auth.uid()) OR e.status <> 'rascunho')
  )
);

-- Anexa (ou substitui) de 0 a 10 fotos na entrevista enquanto ela é editável.
-- Fotos são opcionais e a fonte é opcional. Retorna a quantidade vinculada.
CREATE FUNCTION public.vincular_evidencias_entrevista_ouvir(p_entrevista_id uuid, p_evidencias uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lista uuid[] := coalesce(p_evidencias, '{}'::uuid[]);
  v_total integer;
  v_validas integer;
  v_nucleo text;
  v_status public.status_entrevista_ouvir;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Entre na plataforma para continuar.' USING ERRCODE = '42501';
  END IF;
  SELECT e.nucleo_id, e.status INTO v_nucleo, v_status
  FROM public.entrevistas_ouvir AS e
  WHERE e.id = p_entrevista_id AND e.conector_id = v_uid
  FOR UPDATE;
  IF NOT FOUND
     OR v_status NOT IN ('rascunho', 'ajustes_solicitados')
     OR NOT private.pode_acessar_entrevista_ouvir(v_uid, v_nucleo) THEN
    RAISE EXCEPTION 'A entrevista não está disponível para edição.' USING ERRCODE = '42501';
  END IF;
  IF coalesce(array_ndims(v_lista), 1) <> 1 OR cardinality(v_lista) > 10 THEN
    RAISE EXCEPTION 'A entrevista pode ter até dez fotos.';
  END IF;
  v_total := cardinality(v_lista);
  IF v_total <> (SELECT count(DISTINCT x) FROM unnest(v_lista) AS x) THEN
    RAISE EXCEPTION 'Há fotos duplicadas ou inválidas.';
  END IF;

  -- Ordem determinística para evitar impasses entre tentativas simultâneas.
  PERFORM 1 FROM public.evidencias_fotograficas
    WHERE id = ANY(v_lista) OR entrevista_ouvir_id = p_entrevista_id
    ORDER BY id FOR UPDATE;

  SELECT count(*) INTO v_validas FROM public.evidencias_fotograficas AS f
  WHERE f.id = ANY(v_lista) AND f.pronta AND f.autor_id = v_uid
    AND (
      f.entrevista_ouvir_id = p_entrevista_id
      OR (f.atividade_id IS NULL AND f.mapeamento_id IS NULL AND f.suporte_id IS NULL
          AND f.entrevista_ouvir_id IS NULL AND f.criada_em > now() - interval '24 hours')
    );
  IF v_validas <> v_total THEN
    RAISE EXCEPTION 'Há fotos indisponíveis, expiradas ou vinculadas a outro cadastro.';
  END IF;

  -- Fotos removidas voltam a ser "soltas" e são limpas pela rotina de expiração.
  UPDATE public.evidencias_fotograficas SET entrevista_ouvir_id = NULL
  WHERE entrevista_ouvir_id = p_entrevista_id AND NOT (id = ANY(v_lista));
  UPDATE public.evidencias_fotograficas SET entrevista_ouvir_id = p_entrevista_id
  WHERE id = ANY(v_lista) AND entrevista_ouvir_id IS DISTINCT FROM p_entrevista_id;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION public.vincular_evidencias_entrevista_ouvir(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vincular_evidencias_entrevista_ouvir(uuid, uuid[]) TO authenticated;

-- Lista as fotos da entrevista para o autor e para a Coordenação/Administração.
CREATE FUNCTION public.listar_evidencias_entrevista_ouvir(p_entrevista_id uuid)
RETURNS TABLE (id uuid, caminho text, fonte text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT f.id, f.caminho, f.fonte
  FROM public.evidencias_fotograficas AS f
  JOIN public.entrevistas_ouvir AS e ON e.id = f.entrevista_ouvir_id
  WHERE e.id = p_entrevista_id
    AND f.pronta
    AND auth.uid() IS NOT NULL
    AND private.pode_acessar_entrevista_ouvir(e.conector_id, e.nucleo_id)
    AND (e.conector_id = auth.uid() OR e.status <> 'rascunho')
  ORDER BY f.criada_em, f.id;
$$;
REVOKE ALL ON FUNCTION public.listar_evidencias_entrevista_ouvir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_evidencias_entrevista_ouvir(uuid) TO authenticated;

COMMIT;
