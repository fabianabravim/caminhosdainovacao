BEGIN;

-- This migration depends on the strict test-account scope predicate created by
-- 20261211000001_isolamento_conector_teste.sql. Fail before creating anything if
-- migrations are applied out of order; do not replace this with a permissive stub.
DO $$
BEGIN
  IF to_regprocedure('private.is_global_test_connector(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Migration dependency missing: apply 20261211000001_isolamento_conector_teste.sql before this migration.';
  END IF;
END;
$$;

CREATE TABLE private.ouvir_termos_cancelamento_pendentes (
  entrevista_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  object_path text UNIQUE,
  criado_em timestamptz NOT NULL DEFAULT now(),
  removido_em timestamptz,
  CHECK (object_path IS NULL OR object_path = user_id::text || '/' || entrevista_id::text || '/termo-consentimento.pdf')
);
REVOKE ALL ON TABLE private.ouvir_termos_cancelamento_pendentes FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.pode_remover_termo_cancelado_ouvir(p_user_id uuid, p_object_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM private.ouvir_termos_cancelamento_pendentes AS q
    WHERE p_user_id = auth.uid()
      AND q.user_id = p_user_id
      AND q.object_path = p_object_path
      AND q.removido_em IS NULL
  );
$$;
REVOKE ALL ON FUNCTION private.pode_remover_termo_cancelado_ouvir(uuid, text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION private.pode_remover_termo_cancelado_ouvir(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancelar_rascunho_entrevista_ouvir(p_entrevista_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_nucleo_id text;
  v_status public.status_entrevista_ouvir;
  v_versao integer;
  v_caminho_termo text;
  v_termo_removido_em timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária.' USING ERRCODE = '42501';
  END IF;

  SELECT e.nucleo_id, e.status, e.versao_atual
    INTO v_nucleo_id, v_status, v_versao
  FROM public.entrevistas_ouvir AS e
  WHERE e.id = p_entrevista_id AND e.conector_id = v_user
  FOR UPDATE;

  IF NOT FOUND THEN
    SELECT q.object_path, q.removido_em INTO v_caminho_termo, v_termo_removido_em
    FROM private.ouvir_termos_cancelamento_pendentes AS q
    WHERE q.entrevista_id = p_entrevista_id AND q.user_id = v_user;
    IF FOUND THEN
      IF v_termo_removido_em IS NOT NULL THEN RETURN NULL; END IF;
      RETURN v_caminho_termo;
    END IF;
    RAISE EXCEPTION 'Rascunho não encontrado ou não pertence a esta conta.' USING ERRCODE = '42501';
  END IF;
  IF v_status <> 'rascunho' THEN
    RAISE EXCEPTION 'Somente entrevistas em rascunho podem ser canceladas.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.perfis AS p
    JOIN public.user_roles AS r ON r.user_id = p.user_id
    WHERE p.user_id = v_user
      AND p.ativo
      AND r.role = 'CONECTOR'
      AND NOT private.has_role(v_user, 'COORDENACAO')
      AND NOT private.has_role(v_user, 'ADMINISTRADOR')
      AND (
        (p.nucleo_id IS NOT NULL AND p.nucleo_id = v_nucleo_id)
        OR (p.nucleo_id IS NULL AND v_nucleo_id IS NULL AND private.is_global_test_connector(v_user))
      )
  ) THEN
    RAISE EXCEPTION 'Esta conta não pode cancelar o rascunho.' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.avaliacoes_entrevista_ouvir AS a
    WHERE a.entrevista_id = p_entrevista_id
  ) THEN
    RAISE EXCEPTION 'O rascunho possui registros de avaliação e não pode ser removido.' USING ERRCODE = '23503';
  END IF;

  SELECT r.identificacao ->> 'termo_consentimento_path'
    INTO v_caminho_termo
  FROM public.respostas_entrevista_ouvir AS r
  WHERE r.entrevista_id = p_entrevista_id AND r.versao = v_versao;

  IF v_caminho_termo IS DISTINCT FROM
    (v_user::text || '/' || p_entrevista_id::text || '/termo-consentimento.pdf') THEN
    v_caminho_termo := NULL;
  END IF;

  INSERT INTO private.ouvir_termos_cancelamento_pendentes (entrevista_id, user_id, object_path, removido_em)
  VALUES (p_entrevista_id, v_user, v_caminho_termo, CASE WHEN v_caminho_termo IS NULL THEN now() ELSE NULL END);

  DELETE FROM public.respostas_entrevista_ouvir AS r
  WHERE r.entrevista_id = p_entrevista_id;
  DELETE FROM public.entrevistas_ouvir AS e
  WHERE e.id = p_entrevista_id AND e.conector_id = v_user AND e.status = 'rascunho';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'O rascunho mudou de situação e não foi cancelado.' USING ERRCODE = '40001';
  END IF;

  RETURN v_caminho_termo;
END;
$$;

REVOKE ALL ON FUNCTION public.cancelar_rascunho_entrevista_ouvir(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.cancelar_rascunho_entrevista_ouvir(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.confirmar_remocao_termo_cancelado_ouvir(p_entrevista_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM private.ouvir_termos_cancelamento_pendentes AS q
    JOIN storage.objects AS o ON o.bucket_id = 'ouvir-documentos' AND o.name = q.object_path
    WHERE q.entrevista_id = p_entrevista_id AND q.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'The consent file still exists in Storage.' USING ERRCODE = '55000';
  END IF;
  UPDATE private.ouvir_termos_cancelamento_pendentes AS q
  SET removido_em = now()
  WHERE q.entrevista_id = p_entrevista_id AND q.user_id = auth.uid()
    AND q.removido_em IS NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.confirmar_remocao_termo_cancelado_ouvir(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.confirmar_remocao_termo_cancelado_ouvir(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.listar_termos_cancelados_pendentes_ouvir()
RETURNS TABLE(entrevista_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT q.entrevista_id
  FROM private.ouvir_termos_cancelamento_pendentes AS q
  WHERE q.user_id = auth.uid() AND q.removido_em IS NULL
  ORDER BY q.criado_em;
$$;
REVOKE ALL ON FUNCTION public.listar_termos_cancelados_pendentes_ouvir() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.listar_termos_cancelados_pendentes_ouvir() TO authenticated;

CREATE POLICY "Conectores removem somente seus termos de entrevista OUVIR"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'ouvir-documentos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND storage.filename(name) = 'termo-consentimento.pdf'
  AND private.pode_remover_termo_cancelado_ouvir(auth.uid(), name)
);

CREATE POLICY "Conectores veem somente termos OUVIR pendentes de remoção"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'ouvir-documentos'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND storage.filename(name) = 'termo-consentimento.pdf'
  AND private.pode_remover_termo_cancelado_ouvir(auth.uid(), name)
);

COMMIT;
