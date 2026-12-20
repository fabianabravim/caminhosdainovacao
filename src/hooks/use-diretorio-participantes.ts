import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { diretorioParticipantes } from "@/lib/participantesAtividade";
import { diagnosticoSeguroConsultaConectores } from "@/data/erroConsultaConectores";

async function consultarConectores() {
  const { data, error } = await supabase.rpc("diretorio_participantes_atividade");
  if (error) console.error("[Reconhecer] Falha ao consultar diretório de Conectores", diagnosticoSeguroConsultaConectores(error));
  if (error) throw new Error("Não foi possível consultar os Conectores.");
  return diretorioParticipantes.parse(data);
}

/** Diretório compartilhado pelo bloco de participantes e pelos formulários que precisam dos nomes selecionados. */
export function useDiretorioParticipantes(responsavelId: string) {
  return useQuery({
    queryKey: ["diretorio-participantes", responsavelId],
    queryFn: consultarConectores,
    staleTime: 60_000,
  });
}
