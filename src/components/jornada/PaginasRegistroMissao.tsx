import { useNavigate } from "@tanstack/react-router";
import { AvisoRetomadaRegistro } from "@/components/jornada/AvisoRetomadaRegistro";
import { FormularioArticulacoesRealizadas } from "@/components/jornada/FormularioArticulacoesRealizadas";
import { FormularioMapeamentoOportunidadesLacunas } from "@/components/jornada/FormularioMapeamentoOportunidadesLacunas";
import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { missaoMapeamentoLacunasId } from "@/data/mapeamentoOportunidadesLacunas";
import { useRegistroRetomada } from "@/hooks/use-registro-retomada";

/** Como Oportunidades: ao concluir, cancelar ou descartar, volta à Jornada. */
function useVoltarJornada() {
  const navigate = useNavigate();
  return () => void navigate({ to: "/missoes" });
}

/** Mapeamento de Lacunas em página; com `id`, retoma rascunho ou ajustes do autor. */
export function ConteudoMapeamentoLacunas({ id }: { id?: string | undefined }) {
  const voltar = useVoltarJornada();
  const retomada = useRegistroRetomada(id, missaoMapeamentoLacunasId);
  if (retomada.estado === "carregando" || retomada.estado === "indisponivel") {
    return <AvisoRetomadaRegistro estado={retomada.estado} aoVoltar={voltar} />;
  }
  return <FormularioMapeamentoOportunidadesLacunas
    key={retomada.estado === "pronto" ? retomada.rascunho.id : "novo"}
    missaoId={missaoMapeamentoLacunasId}
    {...(retomada.estado === "pronto" ? { rascunho: retomada.rascunho } : {})}
    origem={null}
    onClose={voltar}
    apresentarComoPagina
  />;
}

/** Articulações Realizadas em página; com `id`, retoma rascunho ou ajustes do autor. */
export function ConteudoArticulacoesRealizadas({ id }: { id?: string | undefined }) {
  const voltar = useVoltarJornada();
  const retomada = useRegistroRetomada(id, missaoArticulacoesRealizadasId);
  if (retomada.estado === "carregando" || retomada.estado === "indisponivel") {
    return <AvisoRetomadaRegistro estado={retomada.estado} aoVoltar={voltar} />;
  }
  return <FormularioArticulacoesRealizadas
    key={retomada.estado === "pronto" ? retomada.rascunho.id : "novo"}
    {...(retomada.estado === "pronto" ? { rascunho: retomada.rascunho } : {})}
    origem={null}
    onClose={voltar}
    apresentarComoPagina
  />;
}
