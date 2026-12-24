import { useId, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { listarArtigos, listarSecoes } from "@/data/wiki";

export const TITULO_WIKI = "Wiki da Inovação";
/** Frase do cartão "Wiki da Inovação" da página /rota-da-inovacao. */
export const SUBTITULO_WIKI = "Um espaço para aprender, compartilhar e conectar conhecimentos.";

const classeFoco =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export type ItemTrilhaWiki =
  | { rotulo: string; to: "/wiki" }
  | { rotulo: string; to: "/wiki/$secao"; secao: string }
  | { rotulo: string };

export function LayoutWiki({
  secaoAtual,
  artigoAtual,
  trilha,
  children,
}: {
  secaoAtual?: string | undefined;
  artigoAtual?: string | undefined;
  trilha: readonly ItemTrilhaWiki[];
  children: ReactNode;
}) {
  return (
    <AppShell titulo={TITULO_WIKI} subtitulo={SUBTITULO_WIKI} mostrarPontos={false} ampla jornadaResponsiva>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <MenuLateralWiki secaoAtual={secaoAtual} artigoAtual={artigoAtual} />
        <div className="min-w-0">
          <TrilhaWiki itens={trilha} />
          <div className="mt-4 min-w-0">{children}</div>
        </div>
      </div>
    </AppShell>
  );
}

export function TrilhaWiki({ itens }: { itens: readonly ItemTrilhaWiki[] }) {
  return (
    <nav aria-label="Trilha de navegação" className="min-w-0">
      <ol className="flex min-w-0 flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
        {itens.map((item, indice) => {
          const ultimo = indice === itens.length - 1;
          return (
            <li key={`${item.rotulo}-${indice}`} className="flex min-w-0 items-center gap-x-1">
              {indice > 0 ? <span aria-hidden="true">/</span> : null}
              {ultimo || !("to" in item) ? (
                <span aria-current={ultimo ? "page" : undefined} className="break-words py-2 font-medium text-foreground">
                  {item.rotulo}
                </span>
              ) : item.to === "/wiki" ? (
                <Link to="/wiki" className={`inline-flex min-h-11 items-center break-words rounded-sm underline-offset-4 hover:text-primary hover:underline ${classeFoco}`}>
                  {item.rotulo}
                </Link>
              ) : (
                <Link
                  to="/wiki/$secao"
                  params={{ secao: item.secao }}
                  className={`inline-flex min-h-11 items-center break-words rounded-sm underline-offset-4 hover:text-primary hover:underline ${classeFoco}`}
                >
                  {item.rotulo}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const classeItemMenu = `flex min-h-11 w-full min-w-0 items-center gap-2 rounded-md px-3 text-left text-sm break-words text-foreground hover:bg-secondary aria-[current=page]:bg-primary/10 aria-[current=page]:font-semibold aria-[current=page]:text-primary ${classeFoco}`;

export function MenuLateralWiki({ secaoAtual, artigoAtual }: { secaoAtual?: string | undefined; artigoAtual?: string | undefined }) {
  const [aberto, setAberto] = useState(false);
  const idLista = useId();
  return (
    <nav aria-label="Seções da Wiki" className="panel min-w-0 rounded-lg p-2 lg:sticky lg:top-24">
      <button
        type="button"
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 text-sm font-semibold lg:hidden ${classeFoco}`}
        aria-expanded={aberto}
        aria-controls={idLista}
        onClick={() => setAberto((atual) => !atual)}
      >
        Seções da Wiki
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${aberto ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      <ul id={idLista} className={`${aberto ? "block" : "hidden"} mt-1 space-y-1 lg:mt-0 lg:block`} data-menu-wiki>
        <li>
          <Link
            to="/wiki"
            activeOptions={{ exact: true }}
            aria-current={!secaoAtual ? "page" : undefined}
            className={classeItemMenu}
          >
            Início da Wiki
          </Link>
        </li>
        {listarSecoes().map((secao) => {
          const artigos = listarArtigos(secao.id);
          return (
            <li key={secao.id}>
              <Link
                to="/wiki/$secao"
                params={{ secao: secao.id }}
                activeOptions={{ exact: true }}
                aria-current={secaoAtual === secao.id && !artigoAtual ? "page" : undefined}
                className={classeItemMenu}
              >
                <span className="min-w-0 flex-1">{secao.titulo}</span>
                {secao.emBreve ? (
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Em breve</span>
                ) : null}
              </Link>
              {artigos.length ? (
                <ul className="ml-3 mt-1 space-y-1 border-l border-border pl-2">
                  {artigos.map((artigo) => (
                    <li key={artigo.id}>
                      <Link
                        to="/wiki/$secao/$artigo"
                        params={{ secao: secao.id, artigo: artigo.id }}
                        activeOptions={{ exact: true }}
                        aria-current={secaoAtual === secao.id && artigoAtual === artigo.id ? "page" : undefined}
                        className={`${classeItemMenu} text-muted-foreground`}
                      >
                        {artigo.titulo}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
