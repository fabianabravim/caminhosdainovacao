BEGIN;

-- A resposta OUVIR já guarda a identificação em JSONB. Esta migration usa
-- campos textuais nesse objeto para manter IDs e snapshots dos responsáveis.
-- A validação e os snapshots ficam no banco para não confiar no navegador.

CREATE FUNCTION private.identificar_conector_entrevista_ouvir(p_user_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', p.user_id::text,
    'nome', p.nome,
    'nucleo', n.nome
  )
  FROM public.perfis AS p
  JOIN public.user_roles AS r ON r.user_id = p.user_id AND r.role = 'CONECTOR'
  JOIN public.conectores_autorizados AS a
    ON a.claimed_by = p.user_id
   AND a.role = 'CONECTOR'
   AND a.ativo
   AND NOT a.demonstrativo
  JOIN public.nucleos_territoriais AS n ON n.id = p.nucleo_id
  WHERE p.user_id = p_user_id
    AND p.ativo
    AND NOT p.demonstrativo
    AND p.nucleo_id IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION private.identificar_conector_entrevista_ouvir(uuid)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.listar_conectores_responsaveis_ouvir()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_resultado jsonb;
BEGIN
  IF auth.uid() IS NULL OR private.identificar_conector_entrevista_ouvir(auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Somente Conectores ativos e autorizados podem consultar os responsáveis OUVIR.'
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

CREATE FUNCTION private.registrar_responsaveis_entrevista_ouvir()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_dono uuid;
  v_forma text;
  v_id_1 uuid;
  v_id_2 uuid;
  v_info_1 jsonb;
  v_info_2 jsonb;
  v_anterior jsonb;
BEGIN
  IF jsonb_typeof(NEW.identificacao) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Confira a identificação da entrevista.';
  END IF;

  SELECT e.conector_id INTO v_dono
  FROM public.entrevistas_ouvir AS e
  WHERE e.id = NEW.entrevista_id;
  IF v_dono IS NULL THEN RAISE EXCEPTION 'Entrevista não encontrada.'; END IF;

  v_forma := NEW.identificacao ->> 'forma_realizacao';
  IF v_forma = 'individual' THEN
    v_id_1 := v_dono;
  ELSIF v_forma = 'dupla' THEN
    BEGIN
      v_id_1 := nullif(btrim(NEW.identificacao ->> 'responsavel_1_id'), '')::uuid;
      v_id_2 := nullif(btrim(NEW.identificacao ->> 'responsavel_2_id'), '')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Selecione dois Conectores válidos para a entrevista em dupla.';
    END;
    IF v_id_1 IS NULL OR v_id_2 IS NULL THEN
      RAISE EXCEPTION 'Selecione os dois Conectores responsáveis pela entrevista.';
    END IF;
    IF v_id_1 = v_id_2 THEN
      RAISE EXCEPTION 'Selecione dois Conectores diferentes para a entrevista em dupla.';
    END IF;
  ELSE
    RAISE EXCEPTION 'Selecione a forma de realização da entrevista: Individual ou Em dupla.';
  END IF;

  -- Preserva os nomes e Núcleos já registrados quando a dupla não mudou,
  -- inclusive se um dos Conectores tiver sido desativado posteriormente.
  IF TG_OP = 'UPDATE'
     AND OLD.identificacao ->> 'forma_realizacao' = v_forma
     AND OLD.identificacao ->> 'responsavel_1_id' = v_id_1::text
     AND coalesce(OLD.identificacao ->> 'responsavel_2_id', '') = coalesce(v_id_2::text, '')
     AND nullif(OLD.identificacao ->> 'responsavel_1_nome', '') IS NOT NULL
     AND nullif(OLD.identificacao ->> 'responsavel_1_nucleo', '') IS NOT NULL
     AND (v_id_2 IS NULL OR (
       nullif(OLD.identificacao ->> 'responsavel_2_nome', '') IS NOT NULL
       AND nullif(OLD.identificacao ->> 'responsavel_2_nucleo', '') IS NOT NULL
     )) THEN
    v_info_1 := jsonb_build_object(
      'id', v_id_1::text,
      'nome', OLD.identificacao ->> 'responsavel_1_nome',
      'nucleo', OLD.identificacao ->> 'responsavel_1_nucleo'
    );
    IF v_id_2 IS NOT NULL THEN
      v_info_2 := jsonb_build_object(
        'id', v_id_2::text,
        'nome', OLD.identificacao ->> 'responsavel_2_nome',
        'nucleo', OLD.identificacao ->> 'responsavel_2_nucleo'
      );
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    SELECT r.identificacao INTO v_anterior
    FROM public.respostas_entrevista_ouvir AS r
    WHERE r.entrevista_id = NEW.entrevista_id AND r.versao < NEW.versao
    ORDER BY r.versao DESC
    LIMIT 1;
    IF v_anterior ->> 'forma_realizacao' = v_forma
       AND v_anterior ->> 'responsavel_1_id' = v_id_1::text
       AND coalesce(v_anterior ->> 'responsavel_2_id', '') = coalesce(v_id_2::text, '')
       AND nullif(v_anterior ->> 'responsavel_1_nome', '') IS NOT NULL
       AND nullif(v_anterior ->> 'responsavel_1_nucleo', '') IS NOT NULL
       AND (v_id_2 IS NULL OR (
         nullif(v_anterior ->> 'responsavel_2_nome', '') IS NOT NULL
         AND nullif(v_anterior ->> 'responsavel_2_nucleo', '') IS NOT NULL
       )) THEN
      v_info_1 := jsonb_build_object(
        'id', v_id_1::text,
        'nome', v_anterior ->> 'responsavel_1_nome',
        'nucleo', v_anterior ->> 'responsavel_1_nucleo'
      );
      IF v_id_2 IS NOT NULL THEN
        v_info_2 := jsonb_build_object(
          'id', v_id_2::text,
          'nome', v_anterior ->> 'responsavel_2_nome',
          'nucleo', v_anterior ->> 'responsavel_2_nucleo'
        );
      END IF;
    END IF;
  END IF;

  IF v_info_1 IS NULL THEN
    v_info_1 := private.identificar_conector_entrevista_ouvir(v_id_1);
  END IF;
  IF v_info_1 IS NULL THEN
    RAISE EXCEPTION 'O Conector responsável não está ativo e autorizado.' USING ERRCODE = '42501';
  END IF;
  IF v_id_2 IS NOT NULL AND v_info_2 IS NULL THEN
    v_info_2 := private.identificar_conector_entrevista_ouvir(v_id_2);
  END IF;
  IF v_id_2 IS NOT NULL AND v_info_2 IS NULL THEN
    RAISE EXCEPTION 'Um dos Conectores selecionados não está ativo e autorizado.' USING ERRCODE = '42501';
  END IF;

  NEW.identificacao := jsonb_set(NEW.identificacao, '{forma_realizacao}', to_jsonb(v_forma), true);
  NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_1_id}', to_jsonb(v_id_1::text), true);
  NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_1_nome}', v_info_1 -> 'nome', true);
  NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_1_nucleo}', v_info_1 -> 'nucleo', true);
  IF v_id_2 IS NULL THEN
    NEW.identificacao := NEW.identificacao - ARRAY[
      'responsavel_2_id', 'responsavel_2_nome', 'responsavel_2_nucleo'
    ];
  ELSE
    NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_2_id}', to_jsonb(v_id_2::text), true);
    NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_2_nome}', v_info_2 -> 'nome', true);
    NEW.identificacao := jsonb_set(NEW.identificacao, '{responsavel_2_nucleo}', v_info_2 -> 'nucleo', true);
  END IF;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.registrar_responsaveis_entrevista_ouvir() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER registrar_responsaveis_entrevista_ouvir
BEFORE INSERT OR UPDATE OF identificacao, status
ON public.respostas_entrevista_ouvir
FOR EACH ROW EXECUTE FUNCTION private.registrar_responsaveis_entrevista_ouvir();

COMMIT;
