import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ResultadosDoNucleo } from "@/components/territorio/ResultadosNucleos";
import { Button } from "@/components/ui/button";
import { useMeuNucleo } from "@/context/meuNucleoBase";

/**
 * "Resultados do Núcleo" no Meu Núcleo: mesmos totais aprovados (RPC resumo_resultados_nucleos)
 * do Perfil Territorial, agrupados pelas letras da ROTA e filtrados pelo Núcleo do Conector.
 * Os antigos indicadoresTerritoriais continuam no contexto, mas não são mais usados aqui.
 */
export function ProgressoNucleo() {
  const { nucleoId } = useMeuNucleo();
  if (!nucleoId) return null;
  return (
    <ResultadosDoNucleo
      nucleoId={nucleoId}
      subtitulo="Registros aprovados pela Coordenação"
      acao={(
        <Button asChild variant="outline" className="min-h-11 sm:min-h-9">
          <Link to="/territorio/$nucleoId" params={{ nucleoId }} search={{ aba: "resultados" }}>
            Ver perfil territorial <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      )}
    />
  );
}
