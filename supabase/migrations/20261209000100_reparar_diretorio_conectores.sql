BEGIN;

-- Recria somente as RPCs de diretório quando a Data API não as reconhece.
-- As regras de elegibilidade e os campos retornados permanecem iguais às RPCs
-- originais; não altera tabelas, dados, RLS ou permissões de tabela.

DO $$
BEGIN
  IF to_regprocedure('private.identificar_conector_atividade(uuid,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: private.identificar_conector_atividade(uuid, boolean).';
  END IF;
  IF to_regprocedure('private.identificar_conector_entrevista_ouvir(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Dependência ausente: private.identificar_conector_entrevista_ouvir(uuid).';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.diretorio_participantes_atividade()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_autor uuid := auth.uid();
  v_responsavel jsonb := private.identificar_conector_atividade(v_autor, false);
  v_opcoes jsonb;
BEGIN
  IF v_responsavel IS NULL THEN
    RAISE EXCEPTION 'Somente Conectores ativos de um Nucleo podem consultar o diretorio.';
  END IF;
  SELECT coalesce(jsonb_agg(
    jsonb_build_object('id', p.user_id, 'nome', p.nome, 'nucleo', n.nome)
    ORDER BY p.nome, n.nome, p.user_id
  ), '[]'::jsonb)
  INTO v_opcoes
  FROM public.perfis AS p
  JOIN public.nucleos_territoriais AS n ON n.id = p.nucleo_id
  WHERE p.ativo AND NOT p.demonstrativo AND p.user_id <> v_autor
    AND private.has_role(p.user_id, 'CONECTOR');
  RETURN jsonb_build_object('responsavel', v_responsavel, 'opcoes', v_opcoes);
END;
$$;
REVOKE ALL ON FUNCTION public.diretorio_participantes_atividade() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.diretorio_participantes_atividade() TO authenticated;

CREATE OR REPLACE FUNCTION public.listar_conectores_responsaveis_ouvir()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_resultado jsonb;
BEGIN
  IF auth.uid() IS NULL OR private.identificar_conector_entrevista_ouvir(auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Somente Conectores ativos e autorizados podem consultar os responsaveis OUVIR.'
      USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object('id', p.user_id::text, 'nome', p.nome, 'nucleo', n.nome)
    ORDER BY p.nome, n.nome, p.user_id
  ), '[]'::jsonb)
  INTO v_resultado
  FROM public.perfis AS p
  JOIN public.user_roles AS r ON r.user_id = p.user_id AND r.role = 'CONECTOR'
  JOIN public.conectores_autorizados AS a
    ON a.claimed_by = p.user_id
   AND a.role = 'CONECTOR'
   AND a.ativo
   AND NOT a.demonstrativo
  JOIN public.nucleos_territoriais AS n ON n.id = p.nucleo_id
  WHERE p.ativo AND NOT p.demonstrativo AND p.nucleo_id IS NOT NULL;

  RETURN v_resultado;
END;
$$;
REVOKE ALL ON FUNCTION public.listar_conectores_responsaveis_ouvir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_conectores_responsaveis_ouvir() TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
