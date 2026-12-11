BEGIN;

-- Amplia a RPC já consumida pelo OUVIR e por Articulações Realizadas para
-- incluir autorizações ativas que ainda aguardam primeiro acesso.
-- Mantém a mesma identidade autenticada, os mesmos campos públicos e o ACL atual.
CREATE OR REPLACE FUNCTION public.listar_conectores_responsaveis_ouvir()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_resultado jsonb;
BEGIN
  IF auth.uid() IS NULL
     OR private.identificar_conector_entrevista_ouvir(auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Somente Conectores ativos e autorizados podem consultar o diretório.'
      USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'id', diretorio.id,
      'nome', diretorio.nome,
      'nucleo', diretorio.nucleo,
      'tipo', diretorio.tipo
    ) ORDER BY diretorio.nome, diretorio.nucleo, diretorio.id
  ), '[]'::jsonb)
  INTO v_resultado
  FROM (
    SELECT
      p.user_id::text AS id,
      p.nome,
      coalesce(n.nome, 'Sem Núcleo fixo') AS nucleo,
      'perfil'::text AS tipo
    FROM public.perfis AS p
    JOIN public.user_roles AS r ON r.user_id = p.user_id AND r.role = 'CONECTOR'
    JOIN public.conectores_autorizados AS a
      ON a.claimed_by = p.user_id
     AND a.role = 'CONECTOR'
     AND a.ativo
     AND NOT a.demonstrativo
    LEFT JOIN public.nucleos_territoriais AS n ON n.id = p.nucleo_id
    WHERE p.ativo AND NOT p.demonstrativo

    UNION ALL

    SELECT
      a.id::text AS id,
      a.nome,
      coalesce(n.nome, 'Sem Núcleo fixo') AS nucleo,
      'autorizacao'::text AS tipo
    FROM public.conectores_autorizados AS a
    LEFT JOIN public.nucleos_territoriais AS n ON n.id = a.nucleo_id
    WHERE a.role = 'CONECTOR'
      AND a.ativo
      AND NOT a.demonstrativo
      AND a.claimed_by IS NULL
  ) AS diretorio;

  RETURN v_resultado;
END;
$$;

COMMIT;
