import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { consolidarAtuacaoConector } from "@/data/atuacaoConector";
import { listarEntrevistasOuvir } from "@/lib/ouvir.functions";

/**
 * "Minha atuação" do Conector nas quatro fontes. Reaproveita as consultas já
 * existentes: atividades, Ambientes e Suporte do MeuNucleoContext e a lista
 * de entrevistas do OUVIR usada pela etapa Ouvir (mesma chave de cache).
 */
export function useAtuacaoConector() {
  const { perfil, abrangenciaGlobalTeste, atividades, mapeamentosAmbienteDoAutor = [], mapeamentosSuporteDoAutor = [] } = useMeuNucleo();
  const excluirTudo = abrangenciaGlobalTeste || perfil.demonstrativo === true;
  const carregarEntrevistas = useServerFn(listarEntrevistasOuvir);
  const ouvir = useQuery({
    queryKey: ["entrevistas-ouvir"],
    queryFn: () => carregarEntrevistas(),
    enabled: !excluirTudo,
  });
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
