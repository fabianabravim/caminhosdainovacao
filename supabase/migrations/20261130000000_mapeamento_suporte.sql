BEGIN;

CREATE TYPE public.tipo_suporte_mapeado AS ENUM ('lei','programa','edital','orgao','evento','pesquisa','outros');
CREATE TABLE public.mapeamentos_suportes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conector_id uuid NOT NULL REFERENCES public.perfis(user_id) ON DELETE RESTRICT,
  nucleo_id text NOT NULL REFERENCES public.nucleos_territoriais(id),
  conector_participante_id uuid REFERENCES public.perfis(user_id) ON DELETE RESTRICT,
  forma_realizacao public.forma_realizacao_atividade NOT NULL,
  participantes_identificacao jsonb NOT NULL,
  municipio text,
  ano_referencia smallint CHECK (ano_referencia BETWEEN 1000 AND 9999),
  tipo public.tipo_suporte_mapeado,
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','em_validacao','ajustes_solicitados','aprovado')),
  versao_atual integer NOT NULL DEFAULT 0 CHECK (versao_atual >= 0),
  chave_cadastro uuid NOT NULL,
  assinatura_envio bytea UNIQUE,
  evidencias_ids uuid[] NOT NULL DEFAULT '{}',
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  enviado_em timestamptz,
  UNIQUE (conector_id,chave_cadastro),
  CHECK ((forma_realizacao = 'dupla') = (conector_participante_id IS NOT NULL)),
  CHECK (conector_participante_id IS DISTINCT FROM conector_id),
  CHECK (cardinality(evidencias_ids) <= 10),
  CHECK (status = 'rascunho' OR (municipio IS NOT NULL AND ano_referencia IS NOT NULL AND tipo IS NOT NULL AND cardinality(evidencias_ids) > 0))
);

CREATE INDEX suportes_autor_data ON public.mapeamentos_suportes(conector_id,atualizado_em DESC);
CREATE INDEX suportes_participante_data ON public.mapeamentos_suportes(conector_participante_id,atualizado_em DESC)
  WHERE status <> 'rascunho';
CREATE INDEX suportes_fila ON public.mapeamentos_suportes(enviado_em) WHERE status = 'em_validacao';

CREATE TABLE public.respostas_mapeamento_suporte (
  suporte_id uuid NOT NULL REFERENCES public.mapeamentos_suportes(id) ON DELETE RESTRICT,
  versao integer NOT NULL CHECK (versao > 0),
  versao_catalogo integer NOT NULL CHECK (versao_catalogo > 0),
  respostas jsonb NOT NULL CHECK (jsonb_typeof(respostas) = 'object'),
  criada_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (suporte_id,versao)
);

CREATE TABLE public.revisoes_mapeamento_suporte (
  suporte_id uuid NOT NULL,
  versao integer NOT NULL,
  revisor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  decisao text NOT NULL CHECK (decisao IN ('aprovado','ajustes_solicitados')),
  comentario text NOT NULL CHECK (length(comentario) <= 2000 AND (decisao = 'aprovado' OR btrim(comentario) <> '')),
  criada_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (suporte_id,versao),
  FOREIGN KEY (suporte_id,versao) REFERENCES public.respostas_mapeamento_suporte(suporte_id,versao) ON DELETE RESTRICT
);

CREATE TABLE private.suporte_operacoes (
  autor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  chave uuid NOT NULL,
  suporte_id uuid NOT NULL REFERENCES public.mapeamentos_suportes(id) ON DELETE RESTRICT,
  assinatura bytea NOT NULL,
  PRIMARY KEY (autor_id,chave)
);
ALTER TABLE private.suporte_operacoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.suporte_operacoes FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE public.mapeamentos_suportes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.respostas_mapeamento_suporte ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revisoes_mapeamento_suporte ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mapeamentos_suportes,public.respostas_mapeamento_suporte,public.revisoes_mapeamento_suporte
  FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.mapeamentos_suportes,public.respostas_mapeamento_suporte,public.revisoes_mapeamento_suporte TO authenticated;

CREATE POLICY "Consulta de suporte por responsável, participante ou revisão"
ON public.mapeamentos_suportes FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.perfis p WHERE p.user_id = (SELECT auth.uid()) AND p.ativo)
  AND (
    (private.has_role((SELECT auth.uid()),'CONECTOR')
      AND private.current_nucleo_id() IS NOT NULL
      AND (conector_id = (SELECT auth.uid()) OR
        (status <> 'rascunho' AND conector_participante_id = (SELECT auth.uid()))))
    OR (status <> 'rascunho' AND (private.has_role((SELECT auth.uid()),'COORDENACAO')
      OR private.has_role((SELECT auth.uid()),'ADMINISTRADOR')))
  )
);
CREATE POLICY "Respostas seguem a visibilidade do suporte"
ON public.respostas_mapeamento_suporte FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.mapeamentos_suportes s WHERE s.id = suporte_id));
CREATE POLICY "Revisões seguem a visibilidade do suporte"
ON public.revisoes_mapeamento_suporte FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.mapeamentos_suportes s WHERE s.id = suporte_id));

COMMIT;
