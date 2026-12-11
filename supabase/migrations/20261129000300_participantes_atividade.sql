BEGIN;

-- Aplicar após 20261129000200_evidencias_fotograficas.sql.
CREATE TYPE public.forma_realizacao_atividade AS ENUM ('individual', 'dupla');
ALTER TABLE public.atividades_conectores
  ADD COLUMN forma_realizacao public.forma_realizacao_atividade,
  ADD COLUMN conector_participante_id uuid REFERENCES public.perfis(user_id) ON DELETE RESTRICT,
  ADD COLUMN participantes_identificacao jsonb,
  ADD CONSTRAINT atividades_participantes_coerentes CHECK (
    (forma_realizacao IS NULL AND conector_participante_id IS NULL)
    OR (forma_realizacao IS NOT DISTINCT FROM 'individual' AND conector_participante_id IS NULL)
    OR (forma_realizacao IS NOT DISTINCT FROM 'dupla' AND conector_participante_id IS NOT NULL AND conector_participante_id <> conector_id)
  );
ALTER TABLE public.mapeamentos_ambientes
  ADD COLUMN forma_realizacao public.forma_realizacao_atividade,
  ADD COLUMN conector_participante_id uuid REFERENCES public.perfis(user_id) ON DELETE RESTRICT,
  ADD COLUMN participantes_identificacao jsonb,
  ADD CONSTRAINT mapeamentos_participantes_coerentes CHECK (
    (forma_realizacao IS NULL AND conector_participante_id IS NULL)
    OR (forma_realizacao IS NOT DISTINCT FROM 'individual' AND conector_participante_id IS NULL)
    OR (forma_realizacao IS NOT DISTINCT FROM 'dupla' AND conector_participante_id IS NOT NULL AND conector_participante_id <> conector_id)
  );

CREATE INDEX atividades_historico_participante ON public.atividades_conectores (conector_participante_id, created_at DESC)
  WHERE conector_participante_id IS NOT NULL;
CREATE INDEX mapeamentos_historico_participante ON public.mapeamentos_ambientes (conector_participante_id, updated_at DESC)
  WHERE conector_participante_id IS NOT NULL;

CREATE FUNCTION private.identificar_conector_atividade(p_id uuid, p_excluir_demonstrativos boolean)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id', p.user_id, 'nome', p.nome, 'nucleo', n.nome)
  FROM public.perfis AS p
  JOIN public.nucleos_territoriais AS n ON n.id = p.nucleo_id
  WHERE p.user_id = p_id AND p.ativo AND private.has_role(p.user_id, 'CONECTOR')
    AND (NOT p_excluir_demonstrativos OR NOT p.demonstrativo);
$$;
REVOKE ALL ON FUNCTION private.identificar_conector_atividade(uuid, boolean) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.diretorio_participantes_atividade()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_autor uuid := auth.uid();
  v_responsavel jsonb := private.identificar_conector_atividade(v_autor, false);
  v_opcoes jsonb;
BEGIN
  IF v_responsavel IS NULL THEN
    RAISE EXCEPTION 'Somente Conectores ativos de um Núcleo podem consultar o diretório.';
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

CREATE FUNCTION private.gravar_participantes_atividade()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_responsavel jsonb; v_participante jsonb;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.conector_id IS DISTINCT FROM OLD.conector_id THEN
      RAISE EXCEPTION 'A autoria da atividade é imutável.';
    END IF;
    IF TG_TABLE_NAME = 'atividades_conectores' AND OLD.status NOT IN ('rascunho', 'ajustes_solicitados')
       AND (NEW.forma_realizacao IS DISTINCT FROM OLD.forma_realizacao
            OR NEW.conector_participante_id IS DISTINCT FROM OLD.conector_participante_id) THEN
      RAISE EXCEPTION 'Os participantes da atividade finalizada estão protegidos.';
    END IF;
    IF NEW.forma_realizacao IS NOT DISTINCT FROM OLD.forma_realizacao
       AND NEW.conector_participante_id IS NOT DISTINCT FROM OLD.conector_participante_id
       AND NOT (OLD.status IN ('rascunho', 'ajustes_solicitados') AND NEW.status NOT IN ('rascunho', 'ajustes_solicitados')) THEN
      NEW.participantes_identificacao := OLD.participantes_identificacao;
      RETURN NEW;
    END IF;
  END IF;

  IF NEW.forma_realizacao IS NULL THEN RAISE EXCEPTION 'Selecione a forma de realização.'; END IF;
  v_responsavel := private.identificar_conector_atividade(NEW.conector_id, false);
  IF v_responsavel IS NULL THEN RAISE EXCEPTION 'O responsável deve ser um Conector ativo.'; END IF;
  IF NEW.forma_realizacao = 'dupla' THEN
    IF NEW.conector_participante_id IS NULL OR NEW.conector_participante_id = NEW.conector_id THEN
      RAISE EXCEPTION 'Selecione outro Conector para a atividade em dupla.';
    END IF;
    v_participante := private.identificar_conector_atividade(NEW.conector_participante_id, true);
    IF v_participante IS NULL THEN RAISE EXCEPTION 'O participante selecionado não está disponível.'; END IF;
  ELSIF NEW.conector_participante_id IS NOT NULL THEN
    RAISE EXCEPTION 'Atividades individuais devem conter apenas o responsável.';
  END IF;
  NEW.participantes_identificacao := jsonb_build_object('responsavel', v_responsavel, 'participante', v_participante);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.gravar_participantes_atividade() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER gravar_participantes_atividade
BEFORE INSERT OR UPDATE OF conector_id, forma_realizacao, conector_participante_id, participantes_identificacao, status
ON public.atividades_conectores FOR EACH ROW EXECUTE FUNCTION private.gravar_participantes_atividade();
CREATE TRIGGER gravar_participantes_mapeamento
BEFORE UPDATE OF conector_id, forma_realizacao, conector_participante_id, participantes_identificacao
ON public.mapeamentos_ambientes FOR EACH ROW EXECUTE FUNCTION private.gravar_participantes_atividade();

CREATE FUNCTION private.participante_pode_consultar(p_participante uuid, p_status text)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT p_participante = auth.uid() AND p_status <> 'rascunho'
    AND private.current_nucleo_id() IS NOT NULL AND private.has_role(auth.uid(), 'CONECTOR');
$$;
REVOKE ALL ON FUNCTION private.participante_pode_consultar(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.participante_pode_consultar(uuid, text) TO authenticated;

CREATE POLICY "Participante pode consultar atividade compartilhada"
ON public.atividades_conectores FOR SELECT TO authenticated
USING (private.participante_pode_consultar(conector_participante_id, status));
CREATE POLICY "Participante pode consultar mapeamento compartilhado"
ON public.mapeamentos_ambientes FOR SELECT TO authenticated
USING (private.participante_pode_consultar(conector_participante_id, status));
CREATE POLICY "Participante pode consultar respostas do mapeamento compartilhado"
ON public.respostas_mapeamento_ambiente FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
  WHERE m.id = mapeamento_id AND private.participante_pode_consultar(m.conector_participante_id, m.status)));
CREATE POLICY "Participante pode consultar revisões do mapeamento compartilhado"
ON public.revisoes_mapeamento_ambiente FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
  WHERE m.id = mapeamento_id AND private.participante_pode_consultar(m.conector_participante_id, m.status)));
CREATE POLICY "Participante pode consultar evidências compartilhadas"
ON public.evidencias_fotograficas FOR SELECT TO authenticated
USING (pronta AND (
  EXISTS (SELECT 1 FROM public.atividades_conectores AS a
    WHERE a.id = atividade_id AND private.participante_pode_consultar(a.conector_participante_id, a.status))
  OR EXISTS (SELECT 1 FROM public.mapeamentos_ambientes AS m
    WHERE m.id = mapeamento_id AND private.participante_pode_consultar(m.conector_participante_id, m.status))
));

ALTER FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean, uuid[])
  RENAME TO salvar_mapeamento_com_evidencias;
ALTER FUNCTION public.salvar_mapeamento_com_evidencias(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean, uuid[])
  SET SCHEMA private;
REVOKE ALL ON FUNCTION private.salvar_mapeamento_com_evidencias(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, boolean, uuid[])
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.salvar_mapeamento_ambiente(
  p_id uuid, p_nome text, p_municipio text, p_tipo public.tipo_ambiente_mapeado,
  p_respostas jsonb, p_forma public.forma_realizacao_atividade,
  p_participante uuid DEFAULT NULL, p_enviar boolean DEFAULT false, p_evidencias uuid[] DEFAULT '{}'::uuid[]
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  IF p_forma IS NULL THEN RAISE EXCEPTION 'Selecione a forma de realização.'; END IF;
  -- Revalidar no envio inclusive quando o participante for o mesmo que estava no rascunho.
  IF p_forma = 'dupla' AND (
    p_participante IS NULL OR p_participante = auth.uid()
    OR private.identificar_conector_atividade(p_participante, true) IS NULL
  ) THEN RAISE EXCEPTION 'Selecione outro Conector ativo para a dupla.'; END IF;
  v_id := private.salvar_mapeamento_com_evidencias(
    p_id, p_nome, p_municipio, p_tipo, p_respostas, p_enviar, p_evidencias
  );
  UPDATE public.mapeamentos_ambientes
    SET forma_realizacao = p_forma, conector_participante_id = p_participante WHERE id = v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado, jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[])
  TO authenticated;

COMMIT;
