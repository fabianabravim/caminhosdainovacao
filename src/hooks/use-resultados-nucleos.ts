import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { consolidarResultadosNucleos, type LinhaResumoResultadosNucleos } from "@/data/resultadosNucleos";

export const CHAVE_RESULTADOS_NUCLEOS = ["resultados-nucleos"] as const;

/**
 * `resumo_resultados_nucleos` ainda não consta de src/integrations/supabase/types.ts (o arquivo
 * gerado não é regenerado aqui). Este cast mínimo descreve só a chamada sem argumentos e mantém
 * o `this` do cliente; a resposta é tratada como desconhecida e validada em
 * consolidarResultadosNucleos.
 */
type ClienteResumoResultados = {
  rpc: (funcao: "resumo_resultados_nucleos") => PromiseLike<{
    data: LinhaResumoResultadosNucleos[] | null;
    error: unknown;
  }>;
};

export async function consultarResultadosNucleos() {
  const { data, error } = await (supabase as unknown as ClienteResumoResultados).rpc("resumo_resultados_nucleos");
  // Sem log: nem a resposta nem o erro do Supabase são registrados.
  if (error) throw new Error("Resultados indisponíveis no momento.");
  return consolidarResultadosNucleos(data);
}

/** Totais aprovados de todos os Núcleos; consultados a cada acesso, sem novas tentativas automáticas. */
export function useResultadosNucleos() {
  return useQuery({
    queryKey: CHAVE_RESULTADOS_NUCLEOS,
    queryFn: consultarResultadosNucleos,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 0,
  });
}
