BEGIN;

-- A mesma foto é reservada uma única vez, inclusive após perda da resposta.
DROP FUNCTION public.reservar_evidencia_fotografica(uuid, text);
CREATE FUNCTION public.reservar_evidencia_fotografica(p_autor uuid, p_fonte text, p_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_existente public.evidencias_fotograficas%ROWTYPE;
  v_fonte text := btrim(coalesce(p_fonte, ''));
BEGIN
  IF p_autor IS NULL OR NOT private.has_role(p_autor, 'CONECTOR')
     OR NOT EXISTS (
       SELECT 1 FROM public.perfis WHERE user_id = p_autor AND ativo AND nucleo_id IS NOT NULL
     ) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Perfil sem permissão para enviar evidências.';
  END IF;
  IF p_id IS NULL THEN RAISE SQLSTATE 'PT400' USING MESSAGE = 'Chave da foto obrigatória.'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_autor::text, 271));
  SELECT * INTO v_existente FROM public.evidencias_fotograficas WHERE id = p_id;
  IF FOUND THEN
    IF v_existente.autor_id <> p_autor OR v_existente.fonte <> v_fonte THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'Chave da foto indisponível.';
    END IF;
    IF v_existente.atividade_id IS NULL AND v_existente.mapeamento_id IS NULL
       AND v_existente.criada_em <= now() - interval '24 hours' THEN
      RAISE SQLSTATE 'PT410' USING MESSAGE = 'Reserva da foto expirada.';
    END IF;
    RETURN p_id;
  END IF;
  IF (SELECT count(*) FROM public.evidencias_fotograficas
      WHERE autor_id = p_autor AND criada_em > now() - interval '1 hour') >= 60
     OR (SELECT count(*) FROM public.evidencias_fotograficas WHERE autor_id = p_autor
      AND atividade_id IS NULL AND mapeamento_id IS NULL AND criada_em > now() - interval '24 hours') >= 30 THEN
    RAISE SQLSTATE 'PT429' USING MESSAGE = 'Limite temporário de uploads atingido.';
  END IF;
  INSERT INTO public.evidencias_fotograficas (id, autor_id, fonte)
  VALUES (p_id, p_autor, v_fonte);
  RETURN p_id;
EXCEPTION WHEN unique_violation THEN
  RAISE SQLSTATE 'PT409' USING MESSAGE = 'Chave da foto indisponível.';
END;
$$;
REVOKE ALL ON FUNCTION public.reservar_evidencia_fotografica(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_evidencia_fotografica(uuid, text, uuid) TO service_role;

ALTER TABLE public.mapeamentos_ambientes
  ADD COLUMN chave_cadastro uuid;
CREATE UNIQUE INDEX mapeamento_chave_cadastro_por_autor
  ON public.mapeamentos_ambientes (conector_id, chave_cadastro) WHERE chave_cadastro IS NOT NULL;

CREATE TABLE private.mapeamento_operacoes (
  autor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  chave uuid NOT NULL,
  mapeamento_id uuid NOT NULL REFERENCES public.mapeamentos_ambientes(id) ON DELETE RESTRICT,
  assinatura bytea NOT NULL,
  PRIMARY KEY (autor_id, chave)
);
ALTER TABLE private.mapeamento_operacoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.mapeamento_operacoes FROM PUBLIC, anon, authenticated, service_role;

ALTER FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado,
  jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[]) SET SCHEMA private;
ALTER FUNCTION private.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado,
  jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[]) RENAME TO salvar_mapeamento_com_participantes;
REVOKE ALL ON FUNCTION private.salvar_mapeamento_com_participantes(uuid, text, text, public.tipo_ambiente_mapeado,
  jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.salvar_mapeamento_ambiente(
  p_id uuid, p_nome text, p_municipio text, p_tipo public.tipo_ambiente_mapeado, p_respostas jsonb,
  p_forma public.forma_realizacao_atividade, p_participante uuid, p_enviar boolean, p_evidencias uuid[],
  p_chave_cadastro uuid, p_chave_operacao uuid
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_autor uuid := auth.uid();
  v_registro public.mapeamentos_ambientes%ROWTYPE;
  v_operacao private.mapeamento_operacoes%ROWTYPE;
  v_assinatura bytea;
  v_id uuid;
BEGIN
  IF v_autor IS NULL OR NOT private.has_role(v_autor, 'CONECTOR') OR private.current_nucleo_id() IS NULL THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE = 'Perfil sem permissão para enviar mapeamentos.';
  END IF;
  IF p_chave_cadastro IS NULL OR p_chave_operacao IS NULL THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Chaves do cadastro obrigatórias.';
  END IF;

  v_assinatura := sha256(convert_to(jsonb_build_array(p_id, p_nome, p_municipio, p_tipo, p_respostas,
    p_forma, p_participante, p_enviar, p_evidencias, p_chave_cadastro)::text, 'UTF8'));
  PERFORM pg_advisory_xact_lock(hashtextextended(v_autor::text || ':' || p_chave_operacao::text, 273));
  SELECT * INTO v_operacao FROM private.mapeamento_operacoes WHERE autor_id = v_autor AND chave = p_chave_operacao;
  IF FOUND THEN
    IF v_operacao.assinatura <> v_assinatura THEN
      RAISE SQLSTATE 'PT409' USING MESSAGE = 'A chave da tentativa já foi usada com outros dados.';
    END IF;
    RETURN v_operacao.mapeamento_id;
  END IF;

  IF p_id IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(v_autor::text || ':' || p_chave_cadastro::text, 272));
    SELECT * INTO v_registro FROM public.mapeamentos_ambientes
      WHERE conector_id = v_autor AND chave_cadastro = p_chave_cadastro FOR UPDATE;
  ELSE
    SELECT * INTO v_registro FROM public.mapeamentos_ambientes
      WHERE conector_id = v_autor AND id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE SQLSTATE 'PT403' USING MESSAGE = 'Cadastro indisponível para este perfil.'; END IF;
  END IF;
  IF v_registro.status NOT IN ('rascunho', 'ajustes_solicitados') THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'Cadastro já enviado.';
  END IF;

  v_id := private.salvar_mapeamento_com_participantes(v_registro.id, p_nome, p_municipio, p_tipo,
    p_respostas, p_forma, p_participante, p_enviar, p_evidencias);
  UPDATE public.mapeamentos_ambientes
  SET chave_cadastro = coalesce(chave_cadastro, p_chave_cadastro)
  WHERE id = v_id;
  INSERT INTO private.mapeamento_operacoes (autor_id, chave, mapeamento_id, assinatura)
    VALUES (v_autor, p_chave_operacao, v_id, v_assinatura);
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado,
  jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[], uuid, uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.salvar_mapeamento_ambiente(uuid, text, text, public.tipo_ambiente_mapeado,
  jsonb, public.forma_realizacao_atividade, uuid, boolean, uuid[], uuid, uuid) TO authenticated;

COMMIT;
