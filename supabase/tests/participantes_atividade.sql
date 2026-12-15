-- Somente para homologação, após 20261129000300 e antes de 20261129000500.
-- Executar com ON_ERROR_STOP. As contas e os registros abaixo são descartados.
BEGIN;

INSERT INTO auth.users (id) VALUES
  ('03000000-0000-4000-8000-000000000001'),
  ('03000000-0000-4000-8000-000000000002'),
  ('03000000-0000-4000-8000-000000000003'),
  ('03000000-0000-4000-8000-000000000004');

INSERT INTO public.perfis (user_id, nome, email, nucleo_id, ativo, demonstrativo)
SELECT u.id, u.nome, u.email, n.id, u.ativo, u.demonstrativo
FROM (VALUES
  ('03000000-0000-4000-8000-000000000001'::uuid, 'Autor de teste', 'autor-participantes@example.invalid', 0, true, false),
  ('03000000-0000-4000-8000-000000000002'::uuid, 'Participante de teste', 'dupla-participantes@example.invalid', 1, true, false),
  ('03000000-0000-4000-8000-000000000003'::uuid, 'Terceiro de teste', 'terceiro-participantes@example.invalid', 1, true, false),
  ('03000000-0000-4000-8000-000000000004'::uuid, 'Conector inativo', 'inativo-participantes@example.invalid', 0, false, false)
) AS u(id, nome, email, posicao, ativo, demonstrativo)
CROSS JOIN LATERAL (SELECT id FROM public.nucleos_territoriais ORDER BY id OFFSET u.posicao LIMIT 1) AS n;

INSERT INTO public.user_roles (user_id, role)
SELECT user_id, 'CONECTOR'::public.app_role FROM public.perfis WHERE email LIKE '%-participantes@example.invalid';

INSERT INTO public.evidencias_fotograficas (id, autor_id, pronta, fonte)
VALUES ('04000000-0000-4000-8000-000000000001', '03000000-0000-4000-8000-000000000001', true, ''),
       ('04000000-0000-4000-8000-000000000002', '03000000-0000-4000-8000-000000000001', true, 'Documento IJSN');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '03000000-0000-4000-8000-000000000001', true);
DO $$
DECLARE v_diretorio jsonb := public.diretorio_participantes_atividade();
BEGIN
  ASSERT v_diretorio -> 'responsavel' ->> 'id' = auth.uid()::text;
  ASSERT EXISTS (SELECT 1 FROM jsonb_array_elements(v_diretorio -> 'opcoes') AS item
    WHERE item ->> 'id' = '03000000-0000-4000-8000-000000000002'
      AND item ->> 'nucleo' <> v_diretorio -> 'responsavel' ->> 'nucleo');
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_diretorio -> 'opcoes') AS item
    WHERE item ->> 'id' IN (auth.uid()::text, '03000000-0000-4000-8000-000000000004'));
  BEGIN
    INSERT INTO public.atividades_conectores
      (conector_id,nucleo_id,tipo_id,data,titulo,descricao,status,forma_realizacao,conector_participante_id)
    VALUES (auth.uid(),private.current_nucleo_id(),'mapeamento_ativo',current_date,'Auto vínculo','Teste','rascunho','dupla',auth.uid());
    ASSERT false, 'O responsável não pode ser seu próprio participante.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%outro Conector%' THEN RAISE; END IF;
  END;
  INSERT INTO public.atividades_conectores
    (id,conector_id,nucleo_id,tipo_id,data,titulo,descricao,status,forma_realizacao,conector_participante_id,evidencias_ids)
  VALUES ('05000000-0000-4000-8000-000000000001',auth.uid(),private.current_nucleo_id(),'mapeamento_ativo',current_date,
    'Atividade em dupla','Teste','em_validacao','dupla','03000000-0000-4000-8000-000000000002',ARRAY['04000000-0000-4000-8000-000000000001'::uuid]);
  PERFORM set_config('teste.mapeamento_participante', public.salvar_mapeamento_ambiente(
    NULL, 'Mapeamento em dupla', 'Vitória', 'outro',
    '{"identificacao":{"endereco":"Teste","anoInicio":"2026","objetivo":"Teste","publicoAlvo":"Teste","mantenedor":"Teste","fontesFinanciamento":"Teste","produtosServicos":"Teste","tipoOutro":"Teste"},"especificas":{},"observacoes":"Teste"}',
    'dupla', '03000000-0000-4000-8000-000000000002', true,
    ARRAY['04000000-0000-4000-8000-000000000002'::uuid]
  )::text, true);
END;
$$;

SELECT set_config('request.jwt.claim.sub', '03000000-0000-4000-8000-000000000002', true);
DO $$
DECLARE
  v_mapeamento uuid := current_setting('teste.mapeamento_participante')::uuid;
  v_alteradas int;
BEGIN
  ASSERT (SELECT count(*) FROM public.atividades_conectores WHERE id = '05000000-0000-4000-8000-000000000001') = 1;
  ASSERT (SELECT count(*) FROM public.evidencias_fotograficas WHERE id = '04000000-0000-4000-8000-000000000001') = 1;
  ASSERT EXISTS (SELECT 1 FROM public.respostas_mapeamento_ambiente WHERE mapeamento_id = v_mapeamento);
  ASSERT EXISTS (SELECT 1 FROM public.evidencias_fotograficas WHERE id = '04000000-0000-4000-8000-000000000002');
  UPDATE public.atividades_conectores SET titulo = 'Edição indevida' WHERE id = '05000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS v_alteradas = ROW_COUNT;
  ASSERT v_alteradas = 0, 'Somente o responsável pode editar.';
  BEGIN
    PERFORM public.salvar_mapeamento_ambiente(v_mapeamento, NULL, NULL, NULL,
      '{"identificacao":{},"especificas":{},"observacoes":""}', 'individual');
    ASSERT false, 'O participante não pode gravar o mapeamento.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%Rascunho não encontrado ou sem permissão%' THEN RAISE; END IF;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '03000000-0000-4000-8000-000000000003', true);
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT 1 FROM public.atividades_conectores WHERE id = '05000000-0000-4000-8000-000000000001');
  ASSERT NOT EXISTS (SELECT 1 FROM public.evidencias_fotograficas WHERE id = '04000000-0000-4000-8000-000000000001');
END $$;
ROLLBACK;
