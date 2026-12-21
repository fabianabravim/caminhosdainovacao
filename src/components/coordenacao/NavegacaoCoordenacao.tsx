import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { ITENS_MENU_COORDENACAO, itemMenuCoordenacaoPorId, type ItemMenuCoordenacao, type ItemMenuCoordenacaoId } from "@/data/navegacaoCoordenacao";
import { rotuloContadorAprovacoes } from "@/data/painelCoordenacao.apresentacao";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const grupos = ["Gestão da rede", "Operação", "Resultados", "Histórico"] as const;
const atalhosInferiores: ItemMenuCoordenacaoId[] = ["visao-geral", "nucleos", "central-aprovacoes", "conectores"];
type RotaInterna = "/coordenacao" | "/coordenacao/ranking" | "/admin-mapeamentos" | "/mapa";

function partesDestino(destino: string) {
  const [pathQuery, hash] = destino.split("#");
  const [path, query] = (pathQuery ?? destino).split("?");
  const search = Object.fromEntries(new URLSearchParams(query ?? "").entries());
  return { path: path as RotaInterna, hash, search };
}

/** `intermediario` acrescenta um nível entre o Painel e a página atual (ex.: Mapa dos Núcleos → Perfil territorial). */
export function TrilhaNavegacaoCoordenacao({ itemId, rotuloAtual, intermediario }: {
  itemId?: ItemMenuCoordenacaoId;
  rotuloAtual?: string;
  intermediario?: { rotulo: string; destino: "/mapa" };
}) {
  const item = itemId ? itemMenuCoordenacaoPorId(itemId) : undefined;
  const rotulo = rotuloAtual ?? item?.rotulo ?? "Painel da Coordenação";
  return <nav aria-label="Trilha de navegação" className="mb-3 hidden min-w-0 flex-wrap items-center gap-2 text-sm leading-5 text-foreground md:flex">
    <Link to="/coordenacao" className="inline-flex min-h-11 max-w-full items-center rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Painel da Coordenação</Link>
    {intermediario ? <><span aria-hidden="true" className="shrink-0">/</span><Link to={intermediario.destino} className="inline-flex min-h-11 max-w-full items-center rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{intermediario.rotulo}</Link></> : null}
    <span aria-hidden="true" className="shrink-0">/</span><span aria-current="page" className="min-w-0 max-w-full truncate font-medium text-foreground">{rotulo}</span>
  </nav>;
}

function classesItem(ativo: boolean) {
  return `tap flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${ativo ? "bg-primary/10 text-primary" : "text-foreground hover:bg-secondary"}`;
}

function ItemNavegacao({ item, totalPendencias, parcial = false, ativo, fechar }: {
  item: ItemMenuCoordenacao;
  totalPendencias: number | null;
  parcial?: boolean | undefined;
  ativo: boolean;
  fechar?: boolean;
}) {
  const conteudo = <>
    <item.Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
    <span className="min-w-0 flex-1">{item.rotulo}</span>
    {item.estado ? <span className="rounded-full bg-secondary px-2 py-1 text-[0.65rem] font-semibold text-muted-foreground">{item.estado}</span> : null}
    {item.contadorAprovacoes && totalPendencias !== null ? <span data-testid="contador-aprovacoes-menu" aria-label={`${rotuloContadorAprovacoes(totalPendencias)} registros aguardando análise${parcial ? ", contagem parcial" : ""}`} className="inline-flex min-w-7 items-center justify-center rounded-full bg-[var(--status-pending-bg)] px-2 py-1 text-xs font-semibold text-[var(--status-pending-fg)]">{rotuloContadorAprovacoes(totalPendencias)}{parcial ? "*" : ""}</span> : null}
  </>;
  if (item.tipo === "em-breve" || !item.destino) return <span aria-disabled="true" className={`${classesItem(false)} cursor-not-allowed text-muted-foreground`}>{conteudo}</span>;

  const { path, hash, search } = partesDestino(item.destino);
  const link = <Link to={path} {...(hash ? { hash } : {})} {...(Object.keys(search).length ? { search: search as never } : {})} aria-current={ativo ? "page" : undefined} className={classesItem(ativo)}>{conteudo}</Link>;
  return fechar ? <SheetClose asChild>{link}</SheetClose> : link;
}

function GruposNavegacao({ totalPendencias, parcial = false, itemAtivo, fechar = false }: {
  totalPendencias: number | null;
  parcial?: boolean | undefined;
  itemAtivo: string;
  fechar?: boolean;
}) {
  return <nav aria-label="Navegação da Coordenação" className="space-y-5">
    {grupos.map((grupo) => <section key={grupo} aria-label={grupo}>
      <h2 className="px-3 pb-2 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{grupo}</h2>
      <ul className="space-y-1">{ITENS_MENU_COORDENACAO.filter((item) => item.grupo === grupo).map((item) => <li key={item.id}>
        <ItemNavegacao item={item} totalPendencias={totalPendencias} parcial={parcial} ativo={item.id === itemAtivo} fechar={fechar} />
      </li>)}</ul>
    </section>)}
  </nav>;
}

export function NavegacaoLateralCoordenacao({ totalPendencias, parcial, itemAtivo }: {
  totalPendencias: number | null;
  parcial?: boolean | undefined;
  itemAtivo: string;
}) {
  return <aside className="hidden lg:block"><div className="sticky top-24 rounded-2xl border border-border/70 bg-surface/80 p-3 shadow-sm">
    <GruposNavegacao totalPendencias={totalPendencias} parcial={parcial} itemAtivo={itemAtivo} />
  </div></aside>;
}

export function NavegacaoMovelCoordenacao({ totalPendencias, parcial, itemAtivo }: {
  totalPendencias: number | null;
  parcial?: boolean | undefined;
  itemAtivo: string;
}) {
  return <>
    <div className="mb-4 flex lg:hidden"><Sheet>
      <SheetTrigger asChild><button type="button" className="tap inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-semibold shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Menu className="h-4 w-4" aria-hidden="true" />Menu</button></SheetTrigger>
      <SheetContent side="left" className="w-[min(88vw,22rem)] overflow-y-auto px-4 pt-12">
        <SheetHeader className="mb-5 text-left"><SheetTitle>Navegação da Coordenação</SheetTitle><SheetDescription>Acesse todas as áreas do painel.</SheetDescription></SheetHeader>
        <GruposNavegacao totalPendencias={totalPendencias} parcial={parcial} itemAtivo={itemAtivo} fechar />
      </SheetContent>
    </Sheet></div>
    <nav aria-label="Atalhos do painel da Coordenação" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-surface/95 shadow-[0_-12px_34px_-24px_color-mix(in_oklab,var(--brand-dark)_38%,transparent)] backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-4 px-1">{atalhosInferiores.map((id) => {
        const item = itemMenuCoordenacaoPorId(id);
        const { path, hash, search } = partesDestino(item.destino!);
        const ativo = item.id === itemAtivo;
        return <li key={item.id}>
          <Link to={path} {...(hash ? { hash } : {})} {...(Object.keys(search).length ? { search: search as never } : {})} aria-current={ativo ? "page" : undefined} className={`tap relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-[0.65rem] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${ativo ? "text-primary" : "text-muted-foreground"}`}>
            <item.Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="max-w-full leading-tight">{item.rotuloAtalho ?? item.rotulo}</span>
            {item.contadorAprovacoes && totalPendencias !== null ? <span aria-label={`${rotuloContadorAprovacoes(totalPendencias)} aguardando análise${parcial ? ", contagem parcial" : ""}`} className="absolute right-2 top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--status-pending-bg)] px-1.5 text-[0.6rem] font-bold text-[var(--status-pending-fg)]">{rotuloContadorAprovacoes(totalPendencias)}{parcial ? "*" : ""}</span> : null}
          </Link>
        </li>;
      })}</ul><div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  </>;
}
