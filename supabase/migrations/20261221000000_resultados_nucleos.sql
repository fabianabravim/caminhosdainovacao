-- Totais de registros APROVADOS por Núcleo e tipo, para a página Territórios.
-- Devolve apenas contagens (nunca nomes, respostas, títulos ou autores).
-- Não altera RLS, tabelas nem funções existentes.
-- Exclui: conta de teste, demonstrativos e autores que não são Conectores (via conectores_autorizados).

CREATE OR REPLACE FUNCTION public.resumo_resultados_nucleos()
RETURNS TABLE (nucleo_id text, tipo text, instrumento text, total integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.perfis p
    WHERE p.user_id = auth.uid() AND p.ativo
  ) OR NOT (
    private.has_role(auth.uid(), 'CONECTOR')
    OR private.has_role(auth.uid(), 'COORDENACAO')
    OR private.has_role(auth.uid(), 'ADMINISTRADOR')
  ) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Acesso restrito a usuários autenticados da plataforma.';
  END IF;

  RETURN QUERY
  WITH autores_validos AS (
    SELECT ca.claimed_by AS user_id
    FROM public.conectores_autorizados ca
    JOIN public.perfis p ON p.user_id = ca.claimed_by
    WHERE ca.claimed_by IS NOT NULL
      AND ca.role = 'CONECTOR'
      AND NOT coalesce(ca.global_test_scope, false)
      AND NOT coalesce(ca.demonstrativo, false)
      AND NOT coalesce(p.demonstrativo, false)
  ),
  registros AS (
    SELECT a.nucleo_id, 'oportunidades'::text AS tipo, NULL::text AS instrumento
    FROM public.atividades_conectores a
    WHERE a.status = 'aprovada' AND a.tipo_id = 'mapeamento_oportunidades'
      AND NOT coalesce(a.demonstrativo, false)
      AND a.nucleo_id IS NOT NULL AND a.conector_id IN (SELECT user_id FROM autores_validos)
    UNION ALL
    SELECT a.nucleo_id, 'lacunas', NULL
    FROM public.atividades_conectores a
    WHERE a.status = 'aprovada' AND a.tipo_id = 'mapeamento_lacunas'
      AND NOT coalesce(a.demonstrativo, false)
      AND a.nucleo_id IS NOT NULL AND a.conector_id IN (SELECT user_id FROM autores_validos)
    UNION ALL
    SELECT a.nucleo_id, 'articulacoes', NULL
    FROM public.atividades_conectores a
    WHERE a.status = 'aprovada' AND a.tipo_id = 'articulacoes_realizadas'
      AND NOT coalesce(a.demonstrativo, false)
      AND a.nucleo_id IS NOT NULL AND a.conector_id IN (SELECT user_id FROM autores_validos)
    UNION ALL
    SELECT m.nucleo_id, 'ambientes', NULL
    FROM public.mapeamentos_ambientes m
    WHERE m.status = 'aprovado'
      AND m.nucleo_id IS NOT NULL AND m.conector_id IN (SELECT user_id FROM autores_validos)
    UNION ALL
    SELECT s.nucleo_id, 'suporte', NULL
    FROM public.mapeamentos_suportes s
    WHERE s.status = 'aprovado'
      AND s.nucleo_id IS NOT NULL AND s.conector_id IN (SELECT user_id FROM autores_validos)
    UNION ALL
    SELECT e.nucleo_id, 'ouvir', e.instrumento::text
    FROM public.entrevistas_ouvir e
    WHERE e.status = 'aprovada'
      AND e.nucleo_id IS NOT NULL AND e.conector_id IN (SELECT user_id FROM autores_validos)
  ),
  grade AS (
    SELECT n.id AS nucleo_id, g.tipo, g.instrumento
    FROM public.nucleos_territoriais n
    CROSS JOIN (VALUES
      ('ouvir','gestores_publicos'), ('ouvir','setor_produtivo'),
      ('ouvir','instituicoes_pesquisa_inovacao'), ('ouvir','inovadores'),
      ('ambientes',NULL), ('suporte',NULL), ('oportunidades',NULL),
      ('lacunas',NULL), ('articulacoes',NULL)
    ) AS g(tipo, instrumento)
  )
  SELECT g.nucleo_id, g.tipo, g.instrumento,
         count(r.nucleo_id)::integer AS total
  FROM grade g
  LEFT JOIN registros r
    ON r.nucleo_id = g.nucleo_id AND r.tipo = g.tipo
   AND r.instrumento IS NOT DISTINCT FROM g.instrumento
  GROUP BY g.nucleo_id, g.tipo, g.instrumento
  ORDER BY g.nucleo_id, g.tipo, g.instrumento;
END;
$$;

REVOKE ALL ON FUNCTION public.resumo_resultados_nucleos() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.resumo_resultados_nucleos() TO authenticated;
