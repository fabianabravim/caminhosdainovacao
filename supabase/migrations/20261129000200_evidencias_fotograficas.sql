BEGIN;

-- Aplicar após 20261129000100_validar_catalogo_mapeamento.sql.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('evidencias-fotograficas', 'evidencias-fotograficas', false, 2000000, ARRAY['image/jpeg']);

CREATE TABLE public.evidencias_fotograficas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  autor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  caminho text GENERATED ALWAYS AS (autor_id::text || '/' || id::text || '.jpg') STORED UNIQUE,
  fonte text NOT NULL DEFAULT '' CHECK (char_length(fonte) <= 500),
  pronta boolean NOT NULL DEFAULT false,
  atividade_id uuid REFERENCES public.atividades_conectores(id) ON DELETE SET NULL,
  mapeamento_id uuid REFERENCES public.mapeamentos_ambientes(id) ON DELETE SET NULL,
  criada_em timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(atividade_id, mapeamento_id) <= 1)
);
CREATE INDEX evidencias_foto_autor_data ON public.evidencias_fotograficas (autor_id, criada_em);
CREATE INDEX evidencias_foto_atividade ON public.evidencias_fotograficas (atividade_id);
CREATE INDEX evidencias_foto_mapeamento ON public.evidencias_fotograficas (mapeamento_id);

-- NULL é exclusivo dos registros anteriores à ativação da regra.
ALTER TABLE public.atividades_conectores
  ADD COLUMN evidencias_ids uuid[],
  ADD COLUMN origem_dados_secundarios boolean NOT NULL DEFAULT false;
ALTER TABLE public.atividades_conectores ALTER COLUMN evidencias_ids SET DEFAULT '{}'::uuid[];
ALTER TABLE public.mapeamentos_ambientes ADD COLUMN evidencias_ids uuid[];

ALTER TABLE public.evidencias_fotograficas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evidencias_fotograficas FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, caminho, fonte) ON public.evidencias_fotograficas TO authenticated;
GRANT ALL ON public.evidencias_fotograficas TO service_role;

-- As consultas ao registro pai continuam sujeitas à RLS vigente. A condição de
-- participante poderá ser acrescida aqui quando a relação estiver aprovada.
CREATE POLICY "Consultar evidência do próprio cadastro ou em revisão"
ON public.evidencias_fotograficas FOR SELECT TO authenticated
USING (
  pronta
  AND EXISTS (SELECT 1 FROM public.perfis AS p WHERE p.user_id = (SELECT auth.uid()) AND p.ativo)
  AND (
    (autor_id = (SELECT auth.uid()) AND atividade_id IS NULL AND mapeamento_id IS NULL
      AND criada_em > now() - interval '24 hours')
    OR (
      (autor_id = (SELECT auth.uid()) OR private.has_role((SELECT auth.uid()), 'COORDENACAO'))
      AND EXISTS (SELECT 1 FROM public.atividades_conectores AS a
        WHERE a.id = atividade_id AND (a.status <> 'rascunho' OR a.conector_id = (SELECT auth.uid())))
    )
    OR (
      (autor_id = (SELECT auth.uid()) OR private.has_role((SELECT auth.uid()), 'COORDENACAO')
        OR private.has_role((SELECT auth.uid()), 'ADMINISTRADOR'))
      AND EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
        WHERE m.id = mapeamento_id AND (m.status <> 'rascunho' OR m.conector_id = (SELECT auth.uid())))
    )
  )
);
CREATE POLICY "Baixar evidência fotográfica privada autorizada"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'evidencias-fotograficas'
  AND EXISTS (SELECT 1 FROM public.evidencias_fotograficas AS e WHERE e.caminho = name)
);
CREATE POLICY "Proteger leitura de evidências de políticas amplas"
ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  bucket_id <> 'evidencias-fotograficas'
  OR EXISTS (SELECT 1 FROM public.evidencias_fotograficas AS e WHERE e.caminho = name)
);
CREATE POLICY "Impedir leitura anônima de evidências"
ON storage.objects AS RESTRICTIVE FOR SELECT TO anon USING (bucket_id <> 'evidencias-fotograficas');
CREATE POLICY "Reservar criação de fotos ao servidor"
ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated WITH CHECK (bucket_id <> 'evidencias-fotograficas');
CREATE POLICY "Reservar alterações de fotos ao servidor"
ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon, authenticated
USING (bucket_id <> 'evidencias-fotograficas') WITH CHECK (bucket_id <> 'evidencias-fotograficas');
CREATE POLICY "Reservar remoção de fotos ao servidor"
ON storage.objects AS RESTRICTIVE FOR DELETE TO anon, authenticated USING (bucket_id <> 'evidencias-fotograficas');

CREATE FUNCTION public.reservar_evidencia_fotografica(p_autor uuid, p_fonte text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT private.has_role(p_autor, 'CONECTOR')
     OR NOT EXISTS (SELECT 1 FROM public.perfis AS p WHERE p.user_id = p_autor AND p.ativo AND p.nucleo_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Perfil sem permissão para enviar evidências.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_autor::text, 271));
  IF (SELECT count(*) FROM public.evidencias_fotograficas
      WHERE autor_id = p_autor AND criada_em > now() - interval '1 hour') >= 60
     OR (SELECT count(*) FROM public.evidencias_fotograficas WHERE autor_id = p_autor
      AND atividade_id IS NULL AND mapeamento_id IS NULL AND criada_em > now() - interval '24 hours') >= 30 THEN
    RAISE EXCEPTION 'Limite temporário de uploads atingido.';
  END IF;
  INSERT INTO public.evidencias_fotograficas (autor_id, fonte)
  VALUES (p_autor, btrim(coalesce(p_fonte, ''))) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.reservar_evidencia_fotografica(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_evidencia_fotografica(uuid, text) TO service_role;

CREATE FUNCTION public.listar_evidencias_fotograficas_expiradas()
RETURNS TABLE (id uuid, caminho text)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  WITH expiradas AS (
    SELECT e.id FROM public.evidencias_fotograficas AS e
    WHERE e.atividade_id IS NULL AND e.mapeamento_id IS NULL
      AND e.criada_em < now() - interval '24 hours'
    ORDER BY e.criada_em LIMIT 50 FOR UPDATE SKIP LOCKED
  )
  UPDATE public.evidencias_fotograficas AS e SET pronta = false
  FROM expiradas WHERE e.id = expiradas.id RETURNING e.id, e.caminho;
$$;
REVOKE ALL ON FUNCTION public.listar_evidencias_fotograficas_expiradas() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listar_evidencias_fotograficas_expiradas() TO service_role;

CREATE FUNCTION private.vincular_evidencias_fotograficas()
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
      OR (e.atividade_id IS NULL AND e.mapeamento_id IS NULL AND e.criada_em > now() - interval '24 hours')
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
REVOKE ALL ON FUNCTION private.vincular_evidencias_fotograficas() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER vincular_fotos_atividade
AFTER INSERT OR UPDATE OF evidencias_ids, status, tipo_id, missao_id, conector_id, origem_dados_secundarios
ON public.atividades_conectores FOR EACH ROW EXECUTE FUNCTION private.vincular_evidencias_fotograficas();
CREATE TRIGGER vincular_fotos_mapeamento
AFTER UPDATE OF evidencias_ids
ON public.mapeamentos_ambientes FOR EACH ROW EXECUTE FUNCTION private.vincular_evidencias_fotograficas();

ALTER FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean)
  RENAME TO salvar_mapeamento_catalogo_v1;
ALTER FUNCTION public.salvar_mapeamento_catalogo_v1(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean)
  SET SCHEMA private;
REVOKE ALL ON FUNCTION private.salvar_mapeamento_catalogo_v1(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.salvar_mapeamento_ambiente(
  p_id uuid, p_nome text, p_municipio text, p_tipo public.tipo_ambiente_mapeado,
  p_respostas jsonb, p_enviar boolean DEFAULT false, p_evidencias uuid[] DEFAULT '{}'::uuid[]
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  v_id := private.salvar_mapeamento_catalogo_v1(
    p_id, p_nome, p_municipio, p_tipo, p_respostas, coalesce(p_enviar, false)
  );
  -- A gravação da versão, a transição de situação e o vínculo das fotos são atômicos.
  UPDATE public.mapeamentos_ambientes
    SET evidencias_ids = coalesce(p_evidencias, '{}'::uuid[]) WHERE id = v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean, uuid[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean, uuid[])
  TO authenticated;

COMMIT;
