BEGIN;

-- A UI e os serviços do cliente não são uma fronteira de segurança. Exija que
-- toda gravação feita sob a sessão autenticada do Conector tenha uma missão
-- conhecida e compatível com o tipo da atividade.
CREATE OR REPLACE FUNCTION private.exigir_missao_atividade_conector()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_papel public.app_role;
  v_missao_valida boolean;
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_papel
  FROM public.user_roles
  WHERE user_id = (SELECT auth.uid())
  ORDER BY CASE role WHEN 'CONECTOR' THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_papel IS DISTINCT FROM 'CONECTOR'::public.app_role THEN
    RETURN NEW;
  END IF;

  IF NEW.missao_id IS NULL THEN
    RAISE EXCEPTION 'Selecione uma missão válida para registrar a atividade.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM (VALUES
      ('mapeamento_ativo', 'exp-mapear-ator'),
      ('mapeamento_ativo', 'exp-ambiente'),
      ('ambiente_inovacao', 'exp-ambiente'),
      ('escuta_territorial', 'exp-escuta'),
      ('articulacao', 'con-articulacao'),
      ('articulacao', 'con-conexao-atores'),
      ('colaboracao_nucleos', 'con-outro-nucleo'),
      ('identificacao_iniciativa', 'des-iniciativa'),
      ('identificacao_vocacao', 'des-vocacao'),
      ('identificacao_oportunidade', 'des-oportunidade'),
      ('evento_oficina', 'tra-mobilizar'),
      ('evento_oficina', 'tra-oficina'),
      ('relatorio', 'tra-resultado')
    ) AS catalogo(tipo_id, missao_id)
    WHERE catalogo.tipo_id = NEW.tipo_id
      AND catalogo.missao_id = NEW.missao_id
  ) INTO v_missao_valida;

  IF NOT v_missao_valida THEN
    RAISE EXCEPTION 'A missão informada não é válida para este tipo de atividade.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.exigir_missao_atividade_conector()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER exigir_missao_atividade_conector
BEFORE INSERT OR UPDATE
ON public.atividades_conectores
FOR EACH ROW
EXECUTE FUNCTION private.exigir_missao_atividade_conector();

COMMIT;
