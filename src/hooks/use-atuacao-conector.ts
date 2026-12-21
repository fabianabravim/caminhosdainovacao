import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { consolidarAtuacaoConector } from "@/data/atuacaoConector";
import { listarEntrevistasOuvir } from "@/lib/ouvir.functions";

/**
 * Entrevistas do OUVIR visíveis ao Conector (mesma consulta e chave de cache da etapa Ouvir).
 * Desligada para a conta de teste e para perfis demonstrativos, que ficam fora das listas.
 */
export function useEntrevistasOuvirAtuacao() {
  const { perfil, abrangenciaGlobalTeste } = useMeuNucleo();
  const excluirTudo = abrangenciaGlobalTeste || perfil.demonstrativo === true;
  const carregarEntrevistas = useServerFn(listarEntrevistasOuvir);
  const consulta = useQuery({
    queryKey: ["entrevistas-ouvir"],
    queryFn: () => carregarEntrevistas(),
    enabled: !excluirTudo,
  });
  return { consulta, excluirTudo };
}

/**
 * "Minha atuação" do Conector nas quatro fontes. Reaproveita as consultas já
 * existentes: atividades, Ambientes e Suporte do MeuNucleoContext e a lista
 * de entrevistas do OUVIR usada pela etapa Ouvir (mesma chave de cache).
 */
export function useAtuacaoConector() {
  const { perfil, atividades, mapeamentosAmbienteDoAutor = [], mapeamentosSuporteDoAutor = [] } = useMeuNucleo();
  const { consulta: ouvir, excluirTudo } = useEntrevistasOuvirAtuacao();
  const atuacao = consolidarAtuacaoConector({
    autorId: perfil.userId,
    excluirTudo,
    atividades,
    ambientes: mapeamentosAmbienteDoAutor,
    suportes: mapeamentosSuporteDoAutor,
    entrevistas: ouvir.data ?? [],
  });
  return { ...atuacao, erroOuvir: !excluirTudo && ouvir.isError };
}
