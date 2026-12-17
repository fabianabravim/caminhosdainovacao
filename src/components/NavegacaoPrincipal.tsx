import { Link } from "@tanstack/react-router";
import { ChevronDown, Lightbulb, MapPinned, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type AbaJornadaId = "visao" | "atividades" | "nucleo";

const abasJornada: { id: AbaJornadaId; rotulo: string }[] = [
  { id: "visao", rotulo: "Visão geral" },
  { id: "atividades", rotulo: "Atividades" },
  { id: "nucleo", rotulo: "Meu Núcleo" },
];

export function NavegacaoJornada({
  aba,
  aoSelecionarAba,
  ocultarNucleo = false,
}: {
  aba: AbaJornadaId;
  aoSelecionarAba: (aba: AbaJornadaId) => void;
  ocultarNucleo?: boolean;
}) {
  return (
    <nav aria-label="Seções da Jornada" className="min-w-0">
      <ul className="flex min-w-0 items-center gap-x-2 max-sm:overflow-x-auto sm:flex-wrap sm:justify-center sm:gap-x-8 sm:gap-y-1 lg:flex-nowrap lg:gap-x-12">
        {abasJornada.filter((item) => !ocultarNucleo || item.id !== "nucleo").map((item) => (
          <li key={item.id} className="min-w-0 shrink-0 max-sm:min-w-min max-sm:flex-[1_0_0px]">
            <Button
              type="button"
              variant="ghost"
              onClick={() => aoSelecionarAba(item.id)}
              aria-current={aba === item.id ? "page" : undefined}
              className={`h-11 min-w-11 whitespace-nowrap rounded-none border-b-2 bg-transparent px-0 text-xs hover:bg-transparent hover:text-primary-foreground focus-visible:ring-secondary max-sm:w-full max-sm:focus-visible:ring-inset sm:h-10 sm:min-w-0 sm:text-sm ${aba === item.id ? "border-secondary font-semibold text-primary-foreground" : "border-transparent font-normal text-secondary"}`}
            >
              {item.rotulo}
            </Button>
          </li>
        ))}
        <li className="min-w-0 shrink-0">
          <MenuTerritoriosInovacao />
        </li>
      </ul>
    </nav>
  );
}

export function MenuTerritoriosInovacao() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-11 min-w-11 whitespace-nowrap rounded-none border-b-2 border-transparent bg-transparent px-0 text-xs font-normal text-primary-foreground hover:border-secondary/60 hover:bg-transparent hover:text-primary-foreground focus-visible:border-secondary focus-visible:ring-0 data-[state=open]:border-secondary sm:h-10 sm:text-sm"
        >
          Territórios da Inovação
          <ChevronDown className="ml-1 h-4 w-4 shrink-0" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        <DropdownMenuItem asChild>
          <Link to="/mapa"><MapPinned aria-hidden="true" />Mapa dos Núcleos</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/descobertas"><Lightbulb aria-hidden="true" />Descobertas</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/indicadores-nucleos"><Trophy aria-hidden="true" />Movimento dos Territórios</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
