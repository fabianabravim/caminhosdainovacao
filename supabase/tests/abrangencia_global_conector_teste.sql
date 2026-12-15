-- Contratos locais para a conta sem Núcleo. Requer as migrations de isolamento
-- e conector_teste_sem_nucleo; toda gravação ocorre dentro de transação revertida.
BEGIN;

DO $$
DECLARE
  v_user uuid;
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM auth.users
  WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com' AND email_confirmed_at IS NOT NULL;
  IF v_count <> 1 THEN RAISE EXCEPTION 'A conta de teste confirmada deve existir exatamente uma vez.'; END IF;
  SELECT id INTO v_user FROM auth.users
  WHERE lower(email) = 'conector.caminhosdainovacao@gmail.com' AND email_confirmed_at IS NOT NULL;
  IF NOT private.is_global_test_connector(v_user)
    OR private.has_role(v_user, 'COORDENACAO')
    OR private.has_role(v_user, 'ADMINISTRADOR')
    OR NOT EXISTS (SELECT 1 FROM public.perfis WHERE user_id=v_user AND ativo AND nucleo_id IS NULL) THEN
    RAISE EXCEPTION 'A identidade não está no escopo ativo de teste como Conector sem Núcleo.';
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', (
  SELECT id::text FROM auth.users WHERE lower(email)='conector.caminhosdainovacao@gmail.com'
), true);
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_id uuid;
  v_respostas jsonb := '{"identificacao":{},"especificas":{},"observacoes":"Rascunho de validação local"}'::jsonb;
BEGIN
  ASSERT private.is_global_test_connector(), 'A identidade autenticada deve corresponder ao escopo de teste.';

  v_id := public.salvar_mapeamento_ambiente_teste_sem_nucleo(
    NULL, NULL, NULL, NULL, v_respostas, 'individual', NULL, false, '{}'::uuid[], gen_random_uuid(), gen_random_uuid()
  );
  ASSERT (SELECT nucleo_id IS NULL AND is_test FROM public.mapeamentos_ambientes WHERE id=v_id),
    'O cadastro individual deve persistir sem Núcleo e com marcador de teste.';
  ASSERT (SELECT count(*) FROM public.mapeamentos_ambientes WHERE id=v_id AND conector_id=auth.uid()) = 1,
    'O próprio Conector de teste deve poder consultar o registro criado.';
  PERFORM set_config('rota.test_record_id', v_id::text, true);

  BEGIN
    PERFORM public.salvar_mapeamento_ambiente_teste_sem_nucleo(
      NULL, NULL, NULL, NULL, v_respostas, 'dupla', gen_random_uuid(), false, '{}'::uuid[], gen_random_uuid(), gen_random_uuid()
    );
    RAISE EXCEPTION 'Cadastro em dupla não deve ser permitido para a conta isolada.';
  EXCEPTION WHEN SQLSTATE 'PT403' THEN NULL;
  END;

  ASSERT NOT has_table_privilege('authenticated','public.conectores_autorizados','UPDATE'),
    'A sessão autenticada não pode alterar a própria autorização.';
END;
$$;

-- A second ordinary Connector cannot read the test-owned row, even with a real Nucleus.
RESET ROLE;
INSERT INTO auth.users (id) VALUES ('08000000-0000-4000-8000-000000000009');
INSERT INTO public.perfis (user_id,nome,email,nucleo_id,ativo,demonstrativo)
SELECT '08000000-0000-4000-8000-000000000009', 'Conector de isolamento', 'isolation-check@example.invalid', n.id, true, false
FROM public.nucleos_territoriais n ORDER BY n.id LIMIT 1;
INSERT INTO public.user_roles (user_id,role) VALUES ('08000000-0000-4000-8000-000000000009','CONECTOR');
SELECT set_config('request.jwt.claim.sub','08000000-0000-4000-8000-000000000009',true);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  ASSERT (SELECT count(*) FROM public.mapeamentos_ambientes WHERE id=current_setting('rota.test_record_id')::uuid) = 0,
    'Outro Conector não pode ler o registro de teste.';
END;
$$;

ROLLBACK;
