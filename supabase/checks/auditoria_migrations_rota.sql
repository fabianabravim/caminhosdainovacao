-- Auditoria somente de leitura das estruturas usadas pelas migrations locais da ROTA.
-- Execute no SQL Editor do projeto wvfmmrvyyjnoptafapbg.
-- Não consulta linhas de dados de negócio e não depende do histórico CLI.
BEGIN TRANSACTION READ ONLY;

-- 1. Relações esperadas, existência e colunas (inclui private e Storage).
WITH esperadas(schema_name, relation_name, migration_name) AS (
  VALUES
    ('public','nucleos_territoriais','20260916012421'),
    ('public','perfis','20260916012421'),
    ('public','user_roles','20260916012421'),
    ('public','conectores_autorizados','20260916012421'),
    ('public','atividades_conectores','20260916012421'),
    ('public','mapeamentos_ambientes','20261129000000'),
    ('public','respostas_mapeamento_ambiente','20261129000000'),
    ('public','revisoes_mapeamento_ambiente','20261129000000'),
    ('public','pontuacoes_missoes','20261129000000'),
    ('public','evidencias_fotograficas','20261129000200'),
    ('public','mapeamentos_suportes','20261130000000'),
    ('public','respostas_mapeamento_suporte','20261130000000'),
    ('public','revisoes_mapeamento_suporte','20261130000000'),
    ('public','entrevistas_ouvir','20261207000000'),
    ('public','respostas_entrevista_ouvir','20261207000000'),
    ('public','avaliacoes_entrevista_ouvir','20261207000000'),
    ('private','suporte_operacoes','20261130000000'),
    ('private','mapeamento_operacoes','20261129000500'),
    ('storage','buckets','20261129000200 / 20261207000000'),
    ('storage','objects','policies de Storage')
)
SELECT e.schema_name,
       e.relation_name,
       e.migration_name,
       c.relkind AS relkind,
       (c.oid IS NOT NULL) AS existe,
       COALESCE(c.relrowsecurity, false) AS rls_habilitada,
       COALESCE(c.relforcerowsecurity, false) AS rls_forcada,
       COALESCE(cols.colunas, '[]'::jsonb) AS colunas
FROM esperadas e
LEFT JOIN pg_catalog.pg_namespace n ON n.nspname = e.schema_name
LEFT JOIN pg_catalog.pg_class c ON c.relnamespace = n.oid AND c.relname = e.relation_name
LEFT JOIN LATERAL (
  SELECT jsonb_agg(jsonb_build_object(
    'nome', a.attname,
    'tipo', pg_catalog.format_type(a.atttypid, a.atttypmod),
    'nullable', NOT a.attnotnull,
    'gerada', a.attgenerated <> '',
    'default', pg_catalog.pg_get_expr(d.adbin, d.adrelid)
  ) ORDER BY a.attnum) AS colunas
  FROM pg_catalog.pg_attribute a
  LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
  WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
) cols ON true
ORDER BY e.schema_name, e.relation_name;

-- 2. Enums relevantes e seus rótulos ordenados.
WITH esperados(schema_name, type_name, migration_name) AS (
  VALUES
    ('public','app_role','20260916012421; ADMINISTRADOR é acrescentado fora da cadeia Supabase local'),
    ('public','tipo_ambiente_mapeado','20261129000000'),
    ('public','forma_realizacao_atividade','20261129000300'),
    ('public','tipo_suporte_mapeado','20261130000000'),
    ('public','status_entrevista_ouvir','20261207000000'),
    ('public','decisao_entrevista_ouvir','20261207000000')
)
SELECT e.schema_name, e.type_name, e.migration_name,
       (t.oid IS NOT NULL AND t.typtype = 'e') AS existe_como_enum,
       COALESCE(array_agg(en.enumlabel::text ORDER BY en.enumsortorder)
         FILTER (WHERE en.enumlabel IS NOT NULL), ARRAY[]::text[]) AS valores
FROM esperados e
LEFT JOIN pg_catalog.pg_namespace n ON n.nspname = e.schema_name
LEFT JOIN pg_catalog.pg_type t ON t.typnamespace = n.oid AND t.typname = e.type_name
LEFT JOIN pg_catalog.pg_enum en ON en.enumtypid = t.oid
GROUP BY e.schema_name, e.type_name, e.migration_name, t.oid, t.typtype
ORDER BY e.schema_name, e.type_name;

-- 3. Rotinas/RPCs esperadas. pg_get_function_identity_arguments distingue overloads.
WITH esperadas(schema_name, routine_name) AS (
  VALUES
    ('public','has_role'),('public','current_nucleo_id'),('public','set_updated_at'),
    ('private','has_role'),('private','current_nucleo_id'),
    ('public','salvar_mapeamento_ambiente'),('private','salvar_mapeamento_ambiente'),
    ('private','salvar_mapeamento_catalogo_v1'),('private','salvar_mapeamento_com_evidencias'),
    ('private','salvar_mapeamento_com_participantes'),('public','revisar_mapeamento_ambiente'),
    ('private','revisar_mapeamento_ambiente'),('public','reservar_evidencia_fotografica'),
    ('public','listar_evidencias_fotograficas_expiradas'),('private','vincular_evidencias_fotograficas'),
    ('private','identificar_conector_atividade'),('public','diretorio_participantes_atividade'),
    ('private','gravar_participantes_atividade'),('private','participante_pode_consultar'),
    ('private','proteger_situacao_atividade'),('public','revisar_atividade_conector'),
    ('private','exigir_missao_atividade_conector'),('private','validar_catalogo_suporte'),
    ('public','salvar_mapeamento_suporte'),('public','revisar_mapeamento_suporte'),
    ('public','salvar_rascunho_entrevista_ouvir'),('public','enviar_entrevista_ouvir'),
    ('public','avaliar_entrevista_ouvir'),('private','pode_acessar_entrevista_ouvir')
)
SELECT e.schema_name, e.routine_name,
       p.oid IS NOT NULL AS existe,
       CASE WHEN p.oid IS NULL THEN NULL ELSE pg_catalog.pg_get_function_identity_arguments(p.oid) END AS argumentos_identidade,
       CASE WHEN p.oid IS NULL THEN NULL ELSE pg_catalog.pg_get_function_result(p.oid) END AS retorno,
       p.prosecdef AS security_definer,
       p.provolatile AS volatilidade,
       p.proconfig AS configuracao
FROM esperadas e
LEFT JOIN pg_catalog.pg_namespace n ON n.nspname = e.schema_name
LEFT JOIN pg_catalog.pg_proc p ON p.pronamespace = n.oid AND p.proname = e.routine_name
ORDER BY e.schema_name, e.routine_name, argumentos_identidade;

-- 4. RLS policies de todas as relações afetadas e de Storage.objects.
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_catalog.pg_policies
WHERE (schemaname, tablename) IN (
  ('public','nucleos_territoriais'),('public','perfis'),('public','user_roles'),
  ('public','conectores_autorizados'),('public','atividades_conectores'),
  ('public','mapeamentos_ambientes'),('public','respostas_mapeamento_ambiente'),
  ('public','revisoes_mapeamento_ambiente'),('public','pontuacoes_missoes'),
  ('public','evidencias_fotograficas'),('public','mapeamentos_suportes'),
  ('public','respostas_mapeamento_suporte'),('public','revisoes_mapeamento_suporte'),
  ('public','entrevistas_ouvir'),('public','respostas_entrevista_ouvir'),
  ('public','avaliacoes_entrevista_ouvir'),('private','suporte_operacoes'),
  ('private','mapeamento_operacoes'),('storage','objects')
)
ORDER BY schemaname, tablename, policyname;

-- 5. Índices em relações afetadas.
SELECT schemaname, tablename, indexname, indexdef
FROM pg_catalog.pg_indexes
WHERE (schemaname, tablename) IN (
  ('public','atividades_conectores'),('public','mapeamentos_ambientes'),
  ('public','respostas_mapeamento_ambiente'),('public','revisoes_mapeamento_ambiente'),
  ('public','pontuacoes_missoes'),('public','evidencias_fotograficas'),
  ('public','mapeamentos_suportes'),('public','respostas_mapeamento_suporte'),
  ('public','revisoes_mapeamento_suporte'),('public','entrevistas_ouvir'),
  ('public','respostas_entrevista_ouvir'),('public','avaliacoes_entrevista_ouvir'),
  ('private','suporte_operacoes'),('private','mapeamento_operacoes')
)
ORDER BY schemaname, tablename, indexname;

-- 6. Constraints (PK, FK, UNIQUE, CHECK, EXCLUDE) e definições.
SELECT ns.nspname AS schema_name, tbl.relname AS table_name, con.conname AS constraint_name,
       con.contype AS constraint_type, pg_catalog.pg_get_constraintdef(con.oid, true) AS definition,
       ref_ns.nspname AS referenced_schema, ref_tbl.relname AS referenced_table,
       con.convalidated AS validated
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class tbl ON tbl.oid = con.conrelid
JOIN pg_catalog.pg_namespace ns ON ns.oid = tbl.relnamespace
LEFT JOIN pg_catalog.pg_class ref_tbl ON ref_tbl.oid = con.confrelid
LEFT JOIN pg_catalog.pg_namespace ref_ns ON ref_ns.oid = ref_tbl.relnamespace
WHERE (ns.nspname, tbl.relname) IN (
  ('public','nucleos_territoriais'),('public','perfis'),('public','user_roles'),
  ('public','conectores_autorizados'),('public','atividades_conectores'),
  ('public','mapeamentos_ambientes'),('public','respostas_mapeamento_ambiente'),
  ('public','revisoes_mapeamento_ambiente'),('public','pontuacoes_missoes'),
  ('public','evidencias_fotograficas'),('public','mapeamentos_suportes'),
  ('public','respostas_mapeamento_suporte'),('public','revisoes_mapeamento_suporte'),
  ('public','entrevistas_ouvir'),('public','respostas_entrevista_ouvir'),
  ('public','avaliacoes_entrevista_ouvir'),('private','suporte_operacoes'),
  ('private','mapeamento_operacoes')
)
ORDER BY ns.nspname, tbl.relname, con.conname;

-- 7. Triggers não internos nas tabelas afetadas.
SELECT ns.nspname AS schema_name, tbl.relname AS table_name, trg.tgname AS trigger_name,
       pg_catalog.pg_get_triggerdef(trg.oid, true) AS definition,
       fn_ns.nspname AS function_schema, fn.proname AS function_name
FROM pg_catalog.pg_trigger trg
JOIN pg_catalog.pg_class tbl ON tbl.oid = trg.tgrelid
JOIN pg_catalog.pg_namespace ns ON ns.oid = tbl.relnamespace
JOIN pg_catalog.pg_proc fn ON fn.oid = trg.tgfoid
JOIN pg_catalog.pg_namespace fn_ns ON fn_ns.oid = fn.pronamespace
WHERE NOT trg.tgisinternal
  AND (ns.nspname, tbl.relname) IN (
    ('public','nucleos_territoriais'),('public','perfis'),('public','conectores_autorizados'),
    ('public','atividades_conectores'),('public','mapeamentos_ambientes'),
    ('public','evidencias_fotograficas'),('public','entrevistas_ouvir'),
    ('public','respostas_entrevista_ouvir'),('public','avaliacoes_entrevista_ouvir')
  )
ORDER BY ns.nspname, tbl.relname, trg.tgname;

-- 8. Buckets usados pelas migrations. Não lista objetos/arquivos do Storage.
SELECT id, name, public, file_size_limit, allowed_mime_types, created_at, updated_at
FROM storage.buckets
WHERE id IN ('evidencias-fotograficas','ouvir-documentos')
ORDER BY id;

-- 9. Dependências FK entre relações esperadas, incluindo schemas de referência.
SELECT src_ns.nspname AS source_schema, src.relname AS source_table,
       con.conname AS foreign_key,
       dst_ns.nspname AS target_schema, dst.relname AS target_table,
       pg_catalog.pg_get_constraintdef(con.oid, true) AS definition
FROM pg_catalog.pg_constraint con
JOIN pg_catalog.pg_class src ON src.oid = con.conrelid
JOIN pg_catalog.pg_namespace src_ns ON src_ns.oid = src.relnamespace
JOIN pg_catalog.pg_class dst ON dst.oid = con.confrelid
JOIN pg_catalog.pg_namespace dst_ns ON dst_ns.oid = dst.relnamespace
WHERE con.contype = 'f'
  AND (src_ns.nspname, src.relname) IN (
    ('public','perfis'),('public','conectores_autorizados'),('public','atividades_conectores'),
    ('public','mapeamentos_ambientes'),('public','respostas_mapeamento_ambiente'),
    ('public','revisoes_mapeamento_ambiente'),('public','pontuacoes_missoes'),
    ('public','evidencias_fotograficas'),('public','mapeamentos_suportes'),
    ('public','respostas_mapeamento_suporte'),('public','revisoes_mapeamento_suporte'),
    ('public','entrevistas_ouvir'),('public','respostas_entrevista_ouvir'),
    ('public','avaliacoes_entrevista_ouvir'),('private','suporte_operacoes'),
    ('private','mapeamento_operacoes')
  )
ORDER BY source_schema, source_table, foreign_key;

-- 10. A relação de histórico é apenas informativa; sua ausência não invalida as demais consultas.
SELECT 'supabase_migrations.schema_migrations' AS history_relation,
       pg_catalog.to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS relation_exists;

COMMIT;
