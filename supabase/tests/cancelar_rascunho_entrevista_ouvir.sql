BEGIN;

DO $$
DECLARE
  v_function text;
  v_delete_policy text;
  v_select_policy text;
  v_storage_guard text;
  v_ack_function text;
  v_list_function text;
  v_security_definer boolean;
  v_guard_security_definer boolean;
  v_ack_security_definer boolean;
  v_list_security_definer boolean;
BEGIN
  IF to_regprocedure('private.is_global_test_connector(uuid)') IS NULL
    OR NOT has_function_privilege('authenticated', 'private.is_global_test_connector(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'private.is_global_test_connector(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'The strict global test connector predicate from the isolation migration is missing or mis-granted.';
  END IF;

  IF to_regprocedure('public.cancelar_rascunho_entrevista_ouvir(uuid)') IS NULL THEN
    RAISE EXCEPTION 'The authenticated draft cancellation function is missing.';
  END IF;

  SELECT p.prosecdef, pg_get_functiondef(p.oid)
    INTO v_security_definer, v_function
  FROM pg_proc AS p
  WHERE p.oid = 'public.cancelar_rascunho_entrevista_ouvir(uuid)'::regprocedure;

  IF NOT v_security_definer
    OR NOT has_function_privilege('authenticated', 'public.cancelar_rascunho_entrevista_ouvir(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.cancelar_rascunho_entrevista_ouvir(uuid)', 'EXECUTE')
    OR has_function_privilege('service_role', 'public.cancelar_rascunho_entrevista_ouvir(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Draft cancellation function privileges are broader or narrower than intended.';
  END IF;

  IF has_table_privilege('authenticated', 'public.entrevistas_ouvir', 'DELETE')
    OR has_table_privilege('authenticated', 'public.respostas_entrevista_ouvir', 'DELETE') THEN
    RAISE EXCEPTION 'Authenticated users must not receive direct DELETE privileges on OUVIR records.';
  END IF;

  IF v_function NOT ILIKE '%e.conector_id = v_user%'
    OR v_function NOT ILIKE '%v_status <> ''rascunho''%'
    OR v_function NOT ILIKE '%r.role = ''CONECTOR''%'
    OR v_function NOT ILIKE '%private.is_global_test_connector(v_user)%'
    OR v_function NOT ILIKE '%avaliacoes_entrevista_ouvir%'
    OR v_function NOT ILIKE '%INSERT INTO private.ouvir_termos_cancelamento_pendentes%'
    OR v_function NOT ILIKE '%private.ouvir_termos_cancelamento_pendentes%'
    OR v_function NOT ILIKE '%DELETE FROM public.respostas_entrevista_ouvir%'
    OR v_function NOT ILIKE '%DELETE FROM public.entrevistas_ouvir%' THEN
    RAISE EXCEPTION 'Cancellation ownership, status, test-scope, or dependent-row checks are incomplete.';
  END IF;

  SELECT qual INTO v_delete_policy
  FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname = 'Conectores removem somente seus termos de entrevista OUVIR'
    AND cmd = 'DELETE';

  IF v_delete_policy IS NULL
    OR v_delete_policy NOT ILIKE '%private.pode_remover_termo_cancelado_ouvir(auth.uid(), name)%'
    OR v_delete_policy NOT ILIKE '%storage.foldername(name)%'
    OR v_delete_policy NOT ILIKE '%storage.filename(name)%'
    OR v_delete_policy ILIKE '%entrevistas_ouvir%' THEN
    RAISE EXCEPTION 'Storage deletion must use the cancellation authorization record, not a deleted interview row.';
  END IF;

  SELECT qual INTO v_select_policy
  FROM pg_policies
  WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname = 'Conectores veem somente termos OUVIR pendentes de remoção'
    AND cmd = 'SELECT';

  IF v_select_policy IS NULL
    OR v_select_policy NOT ILIKE '%bucket_id = ''ouvir-documentos''%'
    OR v_select_policy NOT ILIKE '%storage.foldername(name)%auth.uid()%'
    OR v_select_policy NOT ILIKE '%storage.filename(name)%termo-consentimento.pdf%'
    OR v_select_policy NOT ILIKE '%private.pode_remover_termo_cancelado_ouvir(auth.uid(), name)%' THEN
    RAISE EXCEPTION 'Pending consent files must be visible only to their owner for Storage cleanup.';
  END IF;

  IF to_regclass('private.ouvir_termos_cancelamento_pendentes') IS NULL
    OR to_regprocedure('private.pode_remover_termo_cancelado_ouvir(uuid,text)') IS NULL
    OR to_regprocedure('public.confirmar_remocao_termo_cancelado_ouvir(uuid)') IS NULL
    OR to_regprocedure('public.listar_termos_cancelados_pendentes_ouvir()') IS NULL THEN
    RAISE EXCEPTION 'Durable Storage cleanup authorization or acknowledgement is missing.';
  END IF;

  IF has_table_privilege('authenticated', 'private.ouvir_termos_cancelamento_pendentes', 'SELECT')
    OR has_table_privilege('authenticated', 'private.ouvir_termos_cancelamento_pendentes', 'INSERT')
    OR has_table_privilege('authenticated', 'private.ouvir_termos_cancelamento_pendentes', 'DELETE')
    OR NOT has_function_privilege('authenticated', 'public.confirmar_remocao_termo_cancelado_ouvir(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.confirmar_remocao_termo_cancelado_ouvir(uuid)', 'EXECUTE')
    OR has_function_privilege('service_role', 'public.confirmar_remocao_termo_cancelado_ouvir(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Cleanup queue must remain private and acknowledgement must be authenticated and scoped.';
  END IF;

  SELECT p.prosecdef, pg_get_functiondef(p.oid)
    INTO v_ack_security_definer, v_ack_function
  FROM pg_proc AS p
  WHERE p.oid = 'public.confirmar_remocao_termo_cancelado_ouvir(uuid)'::regprocedure;

  IF NOT v_ack_security_definer
    OR v_ack_function NOT ILIKE '%q.user_id = auth.uid()%'
    OR v_ack_function NOT ILIKE '%storage.objects%'
    OR v_ack_function NOT ILIKE '%The consent file still exists in Storage%' THEN
    RAISE EXCEPTION 'Cleanup authorization cannot be acknowledged before Storage confirms object removal.';
  END IF;

  SELECT p.prosecdef, pg_get_functiondef(p.oid)
    INTO v_list_security_definer, v_list_function
  FROM pg_proc AS p
  WHERE p.oid = 'public.listar_termos_cancelados_pendentes_ouvir()'::regprocedure;

  IF NOT v_list_security_definer
    OR v_list_function NOT ILIKE '%q.user_id = auth.uid()%'
    OR v_list_function NOT ILIKE '%q.removido_em IS NULL%'
    OR NOT has_function_privilege('authenticated', 'public.listar_termos_cancelados_pendentes_ouvir()', 'EXECUTE')
    OR has_function_privilege('anon', 'public.listar_termos_cancelados_pendentes_ouvir()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Pending cleanup recovery must expose only the authenticated user''s own outstanding entries.';
  END IF;

  SELECT p.prosecdef, pg_get_functiondef(p.oid)
    INTO v_guard_security_definer, v_storage_guard
  FROM pg_proc AS p
  WHERE p.oid = 'private.pode_remover_termo_cancelado_ouvir(uuid,text)'::regprocedure;

  IF NOT v_guard_security_definer
    OR v_storage_guard NOT ILIKE '%p_user_id = auth.uid()%'
    OR v_storage_guard NOT ILIKE '%q.user_id = p_user_id%'
    OR v_storage_guard NOT ILIKE '%q.object_path = p_object_path%'
    OR NOT has_function_privilege('authenticated', 'private.pode_remover_termo_cancelado_ouvir(uuid,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'private.pode_remover_termo_cancelado_ouvir(uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Storage cleanup authorization is not restricted to the queued owner and exact object path.';
  END IF;

END;
$$;

ROLLBACK;
