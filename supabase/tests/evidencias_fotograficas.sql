-- Teste transacional preparado para homologação, após aprovação da migração.
-- Esta suíte verifica o estado após 20261129000200 e antes de 20261129000300.
-- A suíte participantes_atividade.sql verifica o compartilhamento após 20261129000300.
-- Executar com ON_ERROR_STOP. Usa dados sintéticos e finaliza com ROLLBACK.
BEGIN;
INSERT INTO auth.users (id) VALUES
  ('01000000-0000-4000-8000-000000000001'),
  ('01000000-0000-4000-8000-000000000002'),
  ('01000000-0000-4000-8000-000000000003');
INSERT INTO public.perfis (user_id, nome, email, nucleo_id)
SELECT id, nome, email, n.id FROM (
  VALUES
    ('01000000-0000-4000-8000-000000000001'::uuid, 'Autor teste', 'autor-evidencia@example.invalid'),
    ('01000000-0000-4000-8000-000000000002'::uuid, 'Terceiro teste', 'terceiro-evidencia@example.invalid'),
    ('01000000-0000-4000-8000-000000000003'::uuid, 'Coordenação teste', 'coordenacao-evidencia@example.invalid')
) AS perfis(id, nome, email)
CROSS JOIN LATERAL (SELECT id FROM public.nucleos_territoriais ORDER BY id LIMIT 1) AS n;
INSERT INTO public.user_roles (user_id, role) VALUES
  ('01000000-0000-4000-8000-000000000001', 'CONECTOR'),
  ('01000000-0000-4000-8000-000000000002', 'CONECTOR'),
  ('01000000-0000-4000-8000-000000000003', 'COORDENACAO');
INSERT INTO public.evidencias_fotograficas (id, autor_id, pronta, fonte) VALUES
  ('02000000-0000-4000-8000-000000000001', '01000000-0000-4000-8000-000000000001', true, ''),
  ('02000000-0000-4000-8000-000000000002', '01000000-0000-4000-8000-000000000001', true, 'IJSN · Documento de teste'),
  ('02000000-0000-4000-8000-000000000003', '01000000-0000-4000-8000-000000000002', true, 'Documento de outro usuário');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '01000000-0000-4000-8000-000000000001', true);
DO $$
DECLARE v_id uuid; v_nucleo text := private.current_nucleo_id();
BEGIN
  INSERT INTO public.atividades_conectores (conector_id,nucleo_id,tipo_id,data,titulo,descricao,status)
  VALUES (auth.uid(),v_nucleo,'mapeamento_ativo',CURRENT_DATE,'Teste','Teste','rascunho') RETURNING id INTO v_id;
  BEGIN
    UPDATE public.atividades_conectores SET status = 'aprovada' WHERE id = v_id;
    ASSERT false, 'A aprovação automática sem foto deveria falhar.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%uma a dez fotos%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.atividades_conectores
    SET status = 'em_validacao', evidencias_ids = ARRAY['02000000-0000-4000-8000-000000000003'::uuid]
    WHERE id = v_id;
    ASSERT false, 'A foto de terceiro deveria ser rejeitada.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%indisponíveis%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.atividades_conectores
    SET status = 'em_validacao', origem_dados_secundarios = true,
      evidencias_ids = ARRAY['02000000-0000-4000-8000-000000000001'::uuid]
    WHERE id = v_id;
    ASSERT false, 'Dados secundários deveriam exigir fonte.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%sem fonte%' THEN RAISE; END IF;
  END;
  UPDATE public.atividades_conectores
  SET status = 'aprovada', origem_dados_secundarios = true,
    evidencias_ids = ARRAY['02000000-0000-4000-8000-000000000002'::uuid]
  WHERE id = v_id;
  ASSERT EXISTS (SELECT 1 FROM public.evidencias_fotograficas WHERE id = '02000000-0000-4000-8000-000000000002'),
    'O autor deve conseguir consultar a foto vinculada.';
END;
$$;

DO $$
DECLARE
  v_id uuid;
  v_respostas jsonb := '{
    "identificacao":{"endereco":"Teste","anoInicio":"2026","objetivo":"Teste",
      "publicoAlvo":"Teste","mantenedor":"Teste","fontesFinanciamento":"Teste",
      "produtosServicos":"Teste","tipoOutro":"Teste"},
    "especificas":{},"observacoes":"Teste"
  }';
BEGIN
  v_id := public.salvar_mapeamento_ambiente(NULL, 'Teste isolado', 'Vitória', 'outro', v_respostas, false);
  BEGIN
    PERFORM public.salvar_mapeamento_ambiente(v_id, 'Teste isolado', 'Vitória', 'outro', v_respostas, true);
    ASSERT false, 'O mapeamento sem foto deveria falhar ao enviar.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%uma a dez fotos%' THEN RAISE; END IF;
  END;
  ASSERT (SELECT status FROM public.mapeamentos_ambientes WHERE id = v_id) = 'rascunho',
    'A tentativa de envio não pode alterar a situação do rascunho.';
  BEGIN
    PERFORM public.salvar_mapeamento_ambiente(v_id, 'Teste isolado', 'Vitória', 'outro', v_respostas, true,
      ARRAY['02000000-0000-4000-8000-000000000002'::uuid]);
    ASSERT false, 'Não deve reutilizar foto de outra atividade.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%outro cadastro%' THEN RAISE; END IF;
  END;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '01000000-0000-4000-8000-000000000002', true);
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT 1 FROM public.evidencias_fotograficas WHERE id = '02000000-0000-4000-8000-000000000002'),
    'Outro Conector do Núcleo não deve obter acesso à foto por esse motivo.';
END $$;

SELECT set_config('request.jwt.claim.sub', '01000000-0000-4000-8000-000000000003', true);
DO $$ BEGIN
  ASSERT EXISTS (SELECT 1 FROM public.evidencias_fotograficas WHERE id = '02000000-0000-4000-8000-000000000002'),
    'A Coordenação deve conseguir consultar a foto vinculada.';
END $$;
ROLLBACK;
