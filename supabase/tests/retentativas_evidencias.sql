-- Homologação, depois de aplicar as seis migrations aprovadas.
-- Executar com ON_ERROR_STOP. A transação descarta todos os dados sintéticos.
BEGIN;

INSERT INTO auth.users (id) VALUES ('09000000-0000-4000-8000-000000000001');
INSERT INTO public.perfis (user_id, nome, email, nucleo_id, ativo, demonstrativo)
SELECT '09000000-0000-4000-8000-000000000001', 'Autor teste', 'retentativa@example.invalid', id, true, false
FROM public.nucleos_territoriais ORDER BY id LIMIT 1;
INSERT INTO public.user_roles (user_id, role)
VALUES ('09000000-0000-4000-8000-000000000001', 'CONECTOR');

SET LOCAL ROLE service_role;
DO $$
DECLARE
  v_autor constant uuid := '09000000-0000-4000-8000-000000000001';
  v_foto constant uuid := '09000000-0000-4000-8000-000000000002';
BEGIN
  ASSERT public.reservar_evidencia_fotografica(v_autor, 'IJSN', v_foto) = v_foto;
  ASSERT public.reservar_evidencia_fotografica(v_autor, 'IJSN', v_foto) = v_foto;
  ASSERT (SELECT count(*) FROM public.evidencias_fotograficas WHERE autor_id = v_autor) = 1;
  BEGIN
    PERFORM public.reservar_evidencia_fotografica(v_autor, 'Outra fonte', v_foto);
    RAISE EXCEPTION 'Uma chave existente não pode alterar a fonte';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL;
  END;
  UPDATE public.evidencias_fotograficas SET pronta = true WHERE id = v_foto;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '09000000-0000-4000-8000-000000000001', true);
DO $$
DECLARE
  v_foto constant uuid := '09000000-0000-4000-8000-000000000002';
  v_cadastro constant uuid := '09000000-0000-4000-8000-000000000003';
  v_operacao constant uuid := '09000000-0000-4000-8000-000000000004';
  v_respostas constant jsonb := '{"identificacao":{"endereco":"Teste","anoInicio":"2026","objetivo":"Teste","publicoAlvo":"Teste","mantenedor":"Teste","fontesFinanciamento":"Teste","produtosServicos":"Teste","tipoOutro":"Teste"},"especificas":{},"observacoes":"Teste"}';
  v_id uuid;
  v_reenvio uuid;
BEGIN
  v_id := public.salvar_mapeamento_ambiente(NULL, 'Ambiente de teste', 'Vitória', 'outro',
    v_respostas, 'individual', NULL, true, ARRAY[v_foto], v_cadastro, v_operacao);
  v_reenvio := public.salvar_mapeamento_ambiente(NULL, 'Ambiente de teste', 'Vitória', 'outro',
    v_respostas, 'individual', NULL, true, ARRAY[v_foto], v_cadastro, v_operacao);
  ASSERT v_id = v_reenvio;
  BEGIN
    PERFORM public.salvar_mapeamento_ambiente(NULL, 'Outro nome', 'Vitória', 'outro',
      v_respostas, 'individual', NULL, true, ARRAY[v_foto], v_cadastro, v_operacao);
    RAISE EXCEPTION 'Uma chave repetida não pode aceitar um payload diferente';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL;
  END;
  ASSERT (SELECT count(*) FROM public.mapeamentos_ambientes WHERE chave_cadastro = v_cadastro) = 1;
  ASSERT (SELECT count(*) FROM public.respostas_mapeamento_ambiente WHERE mapeamento_id = v_id) = 1;
  ASSERT NOT has_table_privilege('authenticated', 'private.mapeamento_operacoes', 'SELECT');
END;
$$;

ROLLBACK;
