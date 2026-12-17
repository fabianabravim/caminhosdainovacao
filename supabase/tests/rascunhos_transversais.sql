BEGIN;

DO $$
DECLARE
  v_def text;
BEGIN
  IF to_regprocedure('public.cancelar_rascunho_formulario(text,uuid)') IS NULL THEN
    RAISE EXCEPTION 'RPC transversal de cancelamento ausente.';
  END IF;
  v_def := pg_get_functiondef('public.cancelar_rascunho_formulario(text,uuid)'::regprocedure);
  IF position('auth.uid()' IN v_def) = 0
    OR position('v_owner IS DISTINCT FROM v_user' IN v_def) = 0
    OR position('v_status IS DISTINCT FROM ''rascunho''' IN v_def) = 0
    OR position('private.has_role(v_user, ''CONECTOR'')' IN v_def) = 0
    OR position('private.has_role(v_user, ''COORDENACAO'')' IN v_def) = 0
    OR position('private.has_role(v_user, ''ADMINISTRADOR'')' IN v_def) = 0
    OR position('private.is_global_test_connector(v_user)' IN v_def) = 0
    OR position('public.pontuacoes_missoes' IN v_def) = 0 THEN
    RAISE EXCEPTION 'A RPC não contém todas as validações de proprietário, perfil, escopo e pontuação.';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.cancelar_rascunho_formulario(text,uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.cancelar_rascunho_formulario(text,uuid)', 'EXECUTE')
    OR EXISTS (
      SELECT 1 FROM pg_proc p
      CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
      WHERE p.oid='public.cancelar_rascunho_formulario(text,uuid)'::regprocedure
        AND acl.grantee=0 AND acl.privilege_type='EXECUTE'
    ) THEN
    RAISE EXCEPTION 'ACL inesperada na RPC transversal de cancelamento.';
  END IF;

  IF to_regclass('private.rascunho_cancelamento_jobs') IS NULL
    OR to_regclass('private.rascunho_cancelamento_arquivos') IS NULL THEN
    RAISE EXCEPTION 'Tabelas privadas para retentativa de limpeza ausentes.';
  END IF;
  IF has_table_privilege('authenticated', 'private.rascunho_cancelamento_jobs', 'SELECT')
    OR has_table_privilege('authenticated', 'private.rascunho_cancelamento_arquivos', 'SELECT') THEN
    RAISE EXCEPTION 'A sessão autenticada não deve ler diretamente as filas privadas.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.atividades_conectores'::regclass AND tgname='validar_campos_obrigatorios_atividade' AND NOT tgisinternal)
    OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.respostas_mapeamento_ambiente'::regclass AND tgname='validar_campos_obrigatorios_mapeamento_ambiente' AND NOT tgisinternal)
    OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.respostas_mapeamento_suporte'::regclass AND tgname='validar_campos_obrigatorios_mapeamento_suporte' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'Um ou mais validadores de envio final não têm trigger.';
  END IF;
END;
$$;

ROLLBACK;
