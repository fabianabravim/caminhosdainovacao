-- Executar em homologação após a revisão e aplicação das migrations.
-- Usar ON_ERROR_STOP. As contas de teste e os registros são descartados.
BEGIN;

INSERT INTO auth.users (id)
VALUES ('06000000-0000-4000-8000-000000000001'),
       ('06000000-0000-4000-8000-000000000002'),
       ('06000000-0000-4000-8000-000000000003');

INSERT INTO public.perfis (user_id, nome, email, nucleo_id, ativo, demonstrativo)
SELECT u.id, u.nome, u.email, n.id, true, false
FROM (VALUES
  ('06000000-0000-4000-8000-000000000001'::uuid, 'Autor teste', 'autor-situacao@example.invalid', 0),
  ('06000000-0000-4000-8000-000000000002'::uuid, 'Dupla teste', 'dupla-situacao@example.invalid', 0),
  ('06000000-0000-4000-8000-000000000003'::uuid, 'Revisor teste', 'revisor-situacao@example.invalid', 0)
) AS u(id, nome, email, posicao)
CROSS JOIN LATERAL (SELECT id FROM public.nucleos_territoriais ORDER BY id OFFSET u.posicao LIMIT 1) AS n;

INSERT INTO public.user_roles (user_id, role)
VALUES ('06000000-0000-4000-8000-000000000001', 'CONECTOR'),
       ('06000000-0000-4000-8000-000000000002', 'CONECTOR'),
       ('06000000-0000-4000-8000-000000000003', 'COORDENACAO');

INSERT INTO public.evidencias_fotograficas (id, autor_id, pronta, fonte)
VALUES ('07000000-0000-4000-8000-000000000001', '06000000-0000-4000-8000-000000000001', true, ''),
       ('07000000-0000-4000-8000-000000000002', '06000000-0000-4000-8000-000000000001', true, '');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '06000000-0000-4000-8000-000000000001', true);

DO $$
DECLARE
  v_id constant uuid := '08000000-0000-4000-8000-000000000001';
  v_foto constant uuid := '07000000-0000-4000-8000-000000000001';
  v_dupla constant uuid := '06000000-0000-4000-8000-000000000002';
  v_status text;
  v_fonte text;
  v_demonstrativo boolean;
BEGIN
  BEGIN
    INSERT INTO public.atividades_conectores
      (conector_id,nucleo_id,tipo_id,data,titulo,descricao,status,forma_realizacao,origem_dados_secundarios,evidencias_ids)
    VALUES (auth.uid(),private.current_nucleo_id(),'mapeamento_ativo',current_date,'Suporte','Teste','em_validacao','individual',true,ARRAY[v_foto]);
    ASSERT false, 'Suporte não pode entrar pelo tipo legado.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%aguarda o instrumento oficial%' THEN RAISE; END IF;
  END;

  BEGIN
    INSERT INTO public.atividades_conectores
      (conector_id,nucleo_id,tipo_id,data,titulo,descricao,status,forma_realizacao,evidencias_ids)
    VALUES (auth.uid(),private.current_nucleo_id(),'mapeamento_ativo',current_date,'Teste','Teste','aprovada','individual',ARRAY[v_foto]);
    ASSERT false, 'Aprovação explícita deve falhar mesmo em missão automática.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%só pode salvar%' THEN RAISE; END IF;
  END;

  INSERT INTO public.atividades_conectores
    (id,conector_id,nucleo_id,tipo_id,data,titulo,descricao,status,forma_realizacao,conector_participante_id,evidencias_ids)
  VALUES (v_id,auth.uid(),private.current_nucleo_id(),'escuta_territorial',current_date,'Teste','Teste','rascunho','dupla',v_dupla,'{}');

  PERFORM set_config('request.jwt.claim.sub', v_dupla::text, true);
  ASSERT NOT EXISTS (SELECT 1 FROM public.atividades_conectores WHERE id = v_id),
    'O participante do mesmo Núcleo não pode consultar o rascunho.';
  PERFORM set_config('request.jwt.claim.sub', '06000000-0000-4000-8000-000000000001', true);

  BEGIN
    UPDATE public.atividades_conectores SET status = 'ajustes_solicitados' WHERE id = v_id;
    ASSERT false, 'O responsável não pode solicitar ajustes.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%só pode salvar%' THEN RAISE; END IF;
  END;

  UPDATE public.atividades_conectores
  SET status = 'em_validacao', evidencias_ids = ARRAY[v_foto] WHERE id = v_id;

  BEGIN
    UPDATE public.atividades_conectores SET status = 'rascunho' WHERE id = v_id;
    ASSERT false, 'O autor não pode retornar um envio a rascunho.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%podem ser editados%' THEN RAISE; END IF;
  END;

  BEGIN
    PERFORM public.revisar_atividade_conector(v_id, true);
    ASSERT false, 'O autor não pode acessar a revisão.';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%Somente a Coordenação%' THEN RAISE; END IF;
  END;

  INSERT INTO public.atividades_conectores
    (conector_id,nucleo_id,tipo_id,data,titulo,descricao,status,forma_realizacao,evidencias_ids,fonte_contribuicao,demonstrativo)
  VALUES (auth.uid(),private.current_nucleo_id(),'mapeamento_ativo',current_date,'Teste','Teste','em_validacao',
    'individual',ARRAY['07000000-0000-4000-8000-000000000002'::uuid],'oportunidades_identificadas',true)
  RETURNING status, fonte_contribuicao, demonstrativo INTO v_status, v_fonte, v_demonstrativo;
  ASSERT v_status = 'aprovada', 'O banco deve manter a aprovação automática legítima.';
  ASSERT v_fonte = 'ativos_inovacao' AND NOT v_demonstrativo, 'Indicadores devem usar catálogo e perfil do autor.';
END;
$$;

SELECT set_config('request.jwt.claim.sub', '06000000-0000-4000-8000-000000000002', true);
DO $$
DECLARE v_alteradas integer;
BEGIN
  UPDATE public.atividades_conectores SET status = 'aprovada' WHERE id = '08000000-0000-4000-8000-000000000001';
  GET DIAGNOSTICS v_alteradas = ROW_COUNT;
  ASSERT v_alteradas = 0, 'O participante deve ter somente acesso de leitura.';
END;
$$;

SELECT set_config('request.jwt.claim.sub', '06000000-0000-4000-8000-000000000003', true);
SELECT public.revisar_atividade_conector('08000000-0000-4000-8000-000000000001', false);

SELECT set_config('request.jwt.claim.sub', '06000000-0000-4000-8000-000000000001', true);
UPDATE public.atividades_conectores
SET status = 'em_validacao', titulo = 'Corrigido'
WHERE id = '08000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', '06000000-0000-4000-8000-000000000003', true);
SELECT public.revisar_atividade_conector('08000000-0000-4000-8000-000000000001', true);

SELECT set_config('request.jwt.claim.sub', '06000000-0000-4000-8000-000000000002', true);
DO $$ BEGIN
  ASSERT EXISTS (SELECT 1 FROM public.atividades_conectores
    WHERE id = '08000000-0000-4000-8000-000000000001' AND status = 'aprovada' AND titulo = 'Corrigido');
  ASSERT EXISTS (SELECT 1 FROM public.evidencias_fotograficas
    WHERE id = '07000000-0000-4000-8000-000000000001');
END $$;

ROLLBACK;
