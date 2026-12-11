-- Somente leitura. Selecionar rota-inovacao-hml (wvfmmrvyyjnoptafapbg)
-- na conexão antes de executar. O catálogo SQL não atesta a identidade do projeto.
-- Conferir também no painel: plano/cota de Storage, uso e franquia de egress,
-- limite global por arquivo e limite de corpo do proxy/runtime. Este SQL não
-- obtém cotas do plano nem a configuração do proxy.
BEGIN READ ONLY;
SET LOCAL search_path = pg_catalog;

SELECT to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS historico_disponivel;

WITH esperadas(versao, arquivo) AS (
  VALUES
    ('20260916012421', 'Base de perfis, Núcleos e atividades'),
    ('20260916012440', 'RLS das atividades'),
    ('20260916013033', 'Atualização de e-mails demonstrativos'),
    ('20261129000000', 'Mapeamento de ambientes'),
    ('20261129000100', 'Validação do catálogo'),
    ('20261129000200', 'Evidências fotográficas'),
    ('20261129000300', 'Participantes da atividade'),
    ('20261129000400', 'Proteção da situação das atividades'),
    ('20261129000500', 'Retomada do envio de evidências e mapeamentos')
),
historico AS (
  SELECT x.versao
  FROM XMLTABLE('/table/row' PASSING
    CASE WHEN to_regclass('supabase_migrations.schema_migrations') IS NOT NULL
        AND has_table_privilege(current_user, to_regclass('supabase_migrations.schema_migrations'), 'SELECT')
      THEN query_to_xml('SELECT version FROM supabase_migrations.schema_migrations', true, false, '')
      ELSE '<table/>'::xml
    END COLUMNS versao text PATH 'version') AS x
)
SELECT coalesce(e.versao, h.versao) AS versao, e.arquivo,
       CASE WHEN e.versao IS NULL THEN 'Somente no histórico remoto'
            WHEN h.versao IS NOT NULL THEN 'Aplicada'
            WHEN NOT coalesce(has_table_privilege(current_user, to_regclass('supabase_migrations.schema_migrations'), 'SELECT'), false)
              THEN 'Histórico indisponível para a sessão'
            ELSE 'Sem registro no histórico da CLI. Conferir o esquema.'
       END AS situacao
FROM esperadas AS e FULL JOIN historico AS h USING (versao)
ORDER BY versao;

SELECT id, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;

SELECT bucket_id,
       count(*) AS objetos,
       coalesce(sum(CASE WHEN (metadata ->> 'size') ~ '^[0-9]+$'
                         THEN (metadata ->> 'size')::numeric END), 0) AS bytes_catalogados
FROM storage.objects
GROUP BY bucket_id ORDER BY bucket_id;

SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects'
ORDER BY policyname;

WITH esperadas(esquema, nome, tipos, autenticado, servico) AS (
  VALUES
    ('public', 'salvar_mapeamento_ambiente', 'uuid, text, text, public.tipo_ambiente_mapeado, jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[], uuid, uuid', true, false),
    ('public', 'revisar_mapeamento_ambiente', 'uuid, uuid, boolean, text', false, true),
    ('public', 'reservar_evidencia_fotografica', 'uuid, text, uuid', false, true),
    ('public', 'listar_evidencias_fotograficas_expiradas', '', false, true),
    ('public', 'diretorio_participantes_atividade', '', true, false),
    ('public', 'revisar_atividade_conector', 'uuid, boolean', true, false),
    ('private', 'salvar_mapeamento_ambiente', 'uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean', false, false),
    ('private', 'salvar_mapeamento_catalogo_v1', 'uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean', false, false),
    ('private', 'salvar_mapeamento_com_evidencias', 'uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean, uuid[]', false, false),
    ('private', 'salvar_mapeamento_com_participantes', 'uuid, text, text, public.tipo_ambiente_mapeado, jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[]', false, false),
    ('private', 'revisar_mapeamento_ambiente', 'uuid, uuid, boolean, text', false, false)
),
encontradas AS (
  SELECT n.nspname::text AS esquema, p.proname::text AS nome, oidvectortypes(p.proargtypes) AS tipos,
         p.oid, p.prosecdef, pg_get_function_arguments(p.oid) AS assinatura
  FROM pg_proc AS p
  JOIN pg_namespace AS n ON n.oid = p.pronamespace
  WHERE EXISTS (SELECT 1 FROM esperadas AS e WHERE e.esquema = n.nspname AND e.nome = p.proname)
)
SELECT esquema, nome, tipos, f.assinatura,
       CASE WHEN f.oid IS NULL THEN 'Ausente'
            WHEN e.autenticado IS NULL THEN 'Assinatura inesperada'
            ELSE 'Encontrada' END AS situacao,
       f.prosecdef AS security_definer,
       has_function_privilege('anon', f.oid, 'EXECUTE') AS anon_executa,
       has_function_privilege('authenticated', f.oid, 'EXECUTE') AS authenticated_executa,
       has_function_privilege('service_role', f.oid, 'EXECUTE') AS service_role_executa,
       NOT has_function_privilege('anon', f.oid, 'EXECUTE')
         AND has_function_privilege('authenticated', f.oid, 'EXECUTE') = e.autenticado
         AND has_function_privilege('service_role', f.oid, 'EXECUTE') = e.servico AS permissoes_conferem
FROM esperadas AS e FULL JOIN encontradas AS f USING (esquema, nome, tipos)
ORDER BY esquema, nome, tipos;

SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('atividades_conectores', 'mapeamentos_ambientes', 'evidencias_fotograficas')
ORDER BY tablename, policyname;

SELECT t.tgname, t.tgenabled, pg_get_triggerdef(t.oid) AS definicao
FROM pg_trigger AS t
WHERE t.tgrelid IN (to_regclass('public.atividades_conectores'), to_regclass('public.mapeamentos_ambientes'))
  AND NOT t.tgisinternal
ORDER BY t.tgrelid, t.tgname;

SELECT to_regclass('private.mapeamento_operacoes') IS NOT NULL AS recibos_de_operacao_instalados,
       c.relrowsecurity AS recibos_com_rls,
       has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS anon_com_acesso,
       has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS autenticado_com_acesso,
       has_table_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS servico_com_acesso_direto
FROM (SELECT 1) AS origem
LEFT JOIN pg_class AS c ON c.oid = to_regclass('private.mapeamento_operacoes');

ROLLBACK;
