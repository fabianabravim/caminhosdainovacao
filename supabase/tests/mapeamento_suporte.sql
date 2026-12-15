-- Executar somente após as três migrations de Suporte autorizadas.
-- Dados sintéticos, com ROLLBACK obrigatório mesmo em caso de erro.
BEGIN;
INSERT INTO auth.users(id) VALUES
  ('16000000-0000-4000-8000-000000000001'),('16000000-0000-4000-8000-000000000002'),
  ('16000000-0000-4000-8000-000000000003');
INSERT INTO public.perfis(user_id,nome,email,nucleo_id,ativo,demonstrativo)
SELECT u.id,u.nome,u.email,n.id,true,false
FROM (VALUES
  ('16000000-0000-4000-8000-000000000001'::uuid,'Autor suporte','autor-suporte@example.invalid',0),
  ('16000000-0000-4000-8000-000000000002'::uuid,'Dupla suporte','dupla-suporte@example.invalid',1),
  ('16000000-0000-4000-8000-000000000003'::uuid,'Coordenação suporte','coord-suporte@example.invalid',0)
) u(id,nome,email,posicao)
CROSS JOIN LATERAL (SELECT id FROM public.nucleos_territoriais ORDER BY id OFFSET u.posicao LIMIT 1) n;
INSERT INTO public.user_roles(user_id,role) VALUES
  ('16000000-0000-4000-8000-000000000001','CONECTOR'),
  ('16000000-0000-4000-8000-000000000001','COORDENACAO'),
  ('16000000-0000-4000-8000-000000000002','CONECTOR'),
  ('16000000-0000-4000-8000-000000000003','COORDENACAO');
INSERT INTO public.evidencias_fotograficas(id,autor_id,pronta,fonte)
VALUES ('16000000-0000-4000-8000-000000000004','16000000-0000-4000-8000-000000000001',true,'Fonte de teste');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE
  v_id uuid;
  v_autor constant uuid := '16000000-0000-4000-8000-000000000001';
  v_dupla constant uuid := '16000000-0000-4000-8000-000000000002';
  v_foto constant uuid := '16000000-0000-4000-8000-000000000004';
  v_cadastro constant uuid := '16000000-0000-4000-8000-000000000005';
  v_operacao constant uuid := '16000000-0000-4000-8000-000000000006';
  v_dados constant jsonb := '{
    "identificacao":{"objetivo":["Objetivo"],"publicoAlvo":[{"indice":0,"complemento":""},{"indice":1,"complemento":""}]},
    "especificas":{"numeroAno":["1/2026"],"abrangencia":[{"indice":0,"complemento":""}],
      "instrumentos":[{"indice":0,"complemento":""},{"indice":5,"complemento":"Instrumento complementar"}]}}';
BEGIN
  v_id := public.salvar_mapeamento_suporte(NULL,v_cadastro,gen_random_uuid(),'dupla',v_dupla,'lei','Vitória',2026::smallint,
    '{"identificacao":{},"especificas":{}}',1,'{}',false,0);
  PERFORM set_config('teste.suporte_id',v_id::text,true);
  PERFORM set_config('request.jwt.claim.sub',v_dupla::text,true);
  ASSERT NOT EXISTS (SELECT 1 FROM public.mapeamentos_suportes WHERE id = v_id), 'Rascunho deve ser privado.';
  PERFORM set_config('request.jwt.claim.sub',v_autor::text,true);
  BEGIN
    PERFORM public.salvar_mapeamento_suporte(v_id,v_cadastro,gen_random_uuid(),'dupla',v_dupla,'lei','Vitória',2026::smallint,
      v_dados,1,'{}',true,1);
    ASSERT false, 'Envio sem evidência deve falhar.';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%uma a dez fotos%' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.salvar_mapeamento_suporte(v_id,v_cadastro,gen_random_uuid(),'dupla',v_dupla,'programa','Vitória',2026::smallint,
      v_dados,1,ARRAY[v_foto],true,1);
    ASSERT false, 'Respostas de outra categoria devem falhar.';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE '%outro tipo%' THEN RAISE; END IF;
  END;
  ASSERT public.salvar_mapeamento_suporte(v_id,v_cadastro,v_operacao,'dupla',v_dupla,'lei','Vitória',2026::smallint,
    v_dados,1,ARRAY[v_foto],true,1) = v_id;
  ASSERT public.salvar_mapeamento_suporte(v_id,v_cadastro,v_operacao,'dupla',v_dupla,'lei','Vitória',2026::smallint,
    v_dados,1,ARRAY[v_foto],true,1) = v_id;
  ASSERT (SELECT count(*) FROM public.respostas_mapeamento_suporte WHERE suporte_id = v_id) = 2;
  BEGIN
    PERFORM public.salvar_mapeamento_suporte(NULL,gen_random_uuid(),gen_random_uuid(),'dupla',v_dupla,'lei','Vitória',2026::smallint,
      v_dados,1,ARRAY[v_foto],true,0);
    ASSERT false, 'Outro identificador de cadastro não permite duplicar o questionário.';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL;
  END;
  BEGIN
    PERFORM public.revisar_mapeamento_suporte(v_id,2,true,'');
    ASSERT false, 'Autor com dois papéis não pode aprovar a própria atividade.';
  EXCEPTION WHEN SQLSTATE 'PT403' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub',v_dupla::text,true);
  ASSERT EXISTS (SELECT 1 FROM public.mapeamentos_suportes WHERE id = v_id);
  ASSERT EXISTS (SELECT 1 FROM public.evidencias_fotograficas WHERE id = v_foto);
  BEGIN
    PERFORM public.salvar_mapeamento_suporte(v_id,v_cadastro,gen_random_uuid(),'dupla',v_autor,'lei','Vitória',2026::smallint,
      v_dados,1,ARRAY[v_foto],true,1);
    ASSERT false, 'Participante deve ter somente leitura.';
  EXCEPTION WHEN SQLSTATE 'PT403' THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000003',true);
  PERFORM public.revisar_mapeamento_suporte(v_id,2,false,'Complemente a fonte.');
  PERFORM set_config('request.jwt.claim.sub',v_autor::text,true);
  ASSERT EXISTS (SELECT 1 FROM public.revisoes_mapeamento_suporte WHERE suporte_id = v_id AND comentario = 'Complemente a fonte.');
  BEGIN
    PERFORM public.salvar_mapeamento_suporte(v_id,v_cadastro,gen_random_uuid(),'dupla',v_dupla,'lei','Vitória',2026::smallint,
      v_dados,1,ARRAY[v_foto],true,1);
    ASSERT false, 'Uma edição iniciada em uma versão anterior deve falhar.';
  EXCEPTION WHEN SQLSTATE 'PT409' THEN NULL;
  END;
  PERFORM public.salvar_mapeamento_suporte(v_id,v_cadastro,gen_random_uuid(),'dupla',v_dupla,'lei','Vitória',2026::smallint,
    v_dados,1,ARRAY[v_foto],true,2);
  PERFORM set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000003',true);
  PERFORM public.revisar_mapeamento_suporte(v_id,3,true,'');
  PERFORM public.revisar_mapeamento_suporte(v_id,3,true,'');
  ASSERT (SELECT count(*) FROM public.pontuacoes_missoes WHERE referencia_id = v_id
    AND referencia_tipo = 'mapeamento_suporte' AND pontos = 40 AND user_id = v_autor) = 1;
  ASSERT (SELECT count(*) FROM public.pontuacoes_missoes WHERE referencia_id = v_id) = 1;
END;
$$;
ROLLBACK;
