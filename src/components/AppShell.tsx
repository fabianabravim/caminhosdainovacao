import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, BookOpen, ChevronDown, LogOut, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BottomNav } from "@/components/BottomNav";
import { LinkAdministracao } from "@/components/LinkAdministracao";
import { ItemReportarProblema } from "@/components/ItemReportarProblema";
import { Celebracao } from "@/components/Celebracao";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useMeuNucleoOpcional } from "@/context/meuNucleoBase";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { limparRascunhosComArquivosPendentes } from "@/lib/rascunhos.functions";
import marcaCaminhos from "@/assets/marca-horizontal-branco.png";

const particulasSobrenome = new Set(["de", "da", "do", "dos", "das"]);

function nomeExibidoPerfil(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length < 2) return partes[0] ?? "";
  const sobrenomes = partes.slice(1).filter((parte) => !particulasSobrenome.has(parte.toLocaleLowerCase("pt-BR")));
  return `${partes[0]} ${sobrenomes.at(-1) ?? partes.at(-1)}`;
}

export function AppShell({
  titulo,
  subtitulo,
  tituloClassName,
  subtituloClassName,
  mostrarPontos = true,
  ampla = false,
  jornadaResponsiva = false,
  voltarSomenteMobile = false,
  rotaPaiVoltar,
  cabecalhoCoordenacao = false,
  navegacao,
  children,
}: {
  titulo: string;
  subtitulo?: import("react").ReactNode;
  tituloClassName?: string;
  subtituloClassName?: string;
  /** Mostra o selo individual de pontos/nível (false na Jornada territorial). */
  mostrarPontos?: boolean;
  /** Permite experiências territoriais amplas sem alterar as demais telas. */
  ampla?: boolean;
  /** Ativa somente os ajustes responsivos próprios da página Jornada. */
  jornadaResponsiva?: boolean;
  /** Mantém a ação Voltar disponível apenas em telas móveis quando a página tem breadcrumb. */
  voltarSomenteMobile?: boolean;
  /** Destino de retorno quando a página foi aberta sem histórico anterior. */
  rotaPaiVoltar?: "/coordenacao" | "/jornada" | "/mapa" | undefined;
  /** Aplica a composição compacta da Coordenação somente abaixo do breakpoint sm da área. */
  cabecalhoCoordenacao?: boolean;
  /** Navegação local fornecida pela página, separada do menu principal. */
  navegacao?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const limparPendenciasRascunho = useServerFn(limparRascunhosComArquivosPendentes);
  const canGoBack = useCanGoBack();
  const [sessaoAtiva, setSessaoAtiva] = useState(false);
  const [nomeAutenticado, setNomeAutenticado] = useState("");
  const [saindo, setSaindo] = useState(false);
  const [erroSaida, setErroSaida] = useState<string | null>(null);
  const meuNucleo = useMeuNucleoOpcional();
  const menuPerfilAtivo = sessaoAtiva || Boolean(meuNucleo);
  const cabecalhoConectorMobile = meuNucleo?.perfil?.perfil === "CONECTOR" || (!meuNucleo && mostrarPontos);
  const exibirPerfilCompleto = mostrarPontos || meuNucleo?.perfil?.perfil === "CONECTOR";
  const nomePerfil = meuNucleo?.perfil?.nome.trim() || nomeAutenticado;
  const nomeBotaoPerfil = nomeExibidoPerfil(nomePerfil);
  const partesNome = nomePerfil.trim().split(/\s+/).filter(Boolean);
  const iniciaisPerfil = partesNome.length > 1
    ? `${partesNome[0]![0]}${partesNome.at(-1)![0]}`.toLocaleUpperCase("pt-BR")
    : partesNome[0] ?? "";
  const pontos = meuNucleo?.pontuacaoConector ?? 0;


  useEffect(() => {
    let ativo = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (ativo) {
        setSessaoAtiva(Boolean(data.session));
        const metadata = data.session?.user.user_metadata;
        const nome = metadata && typeof metadata === "object"
          ? [metadata["full_name"], metadata["name"], metadata["nome"]].find((valor) => typeof valor === "string" && valor.trim())
          : undefined;
        setNomeAutenticado(typeof nome === "string" ? nome.trim() : "");
      }
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      if (ativo) {
        setSessaoAtiva(Boolean(sessao));
        const metadata = sessao?.user.user_metadata;
        const nome = metadata && typeof metadata === "object"
          ? [metadata["full_name"], metadata["name"], metadata["nome"]].find((valor) => typeof valor === "string" && valor.trim())
          : undefined;
        setNomeAutenticado(typeof nome === "string" ? nome.trim() : "");
      }
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!sessaoAtiva) return;
    void limparPendenciasRascunho().catch(() => undefined);
  }, [limparPendenciasRascunho, sessaoAtiva]);

  async function encerrarSessao() {
    setSaindo(true);
    setErroSaida(null);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/entrar", replace: true });
    } catch {
      setErroSaida("Não foi possível encerrar a sessão. Tente novamente.");
      setSaindo(false);
    }
  }

  function voltar() {
    if (canGoBack && router.history.canGoBack()) {
      router.history.back();
      return;
    }
    void navigate({ to: rotaPaiVoltar ?? (cabecalhoCoordenacao ? "/coordenacao" : "/jornada"), replace: true });
  }

  return (
    <div className={`topo-lines min-h-screen bg-background pb-24 ${jornadaResponsiva ? "min-w-0 overflow-x-clip" : cabecalhoConectorMobile ? "max-sm:min-w-0 max-sm:overflow-x-clip" : ""}`}>
      <Celebracao />
      <header className={`sticky top-0 z-30 border-b border-primary-foreground/15 bg-brand-dark px-4 text-primary-foreground ${cabecalhoCoordenacao ? "max-md:min-h-[calc(56px+env(safe-area-inset-top))] max-md:pt-[env(safe-area-inset-top)] max-md:pb-0 md:py-3" : jornadaResponsiva || cabecalhoConectorMobile ? "py-2 sm:py-3" : "py-3"}`}>
        <div className={`mx-auto grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 ${cabecalhoCoordenacao ? "max-md:min-h-14 max-md:grid-cols-[2.5rem_minmax(0,1fr)_auto] max-md:gap-x-2" : ""} ${cabecalhoConectorMobile ? "max-sm:gap-y-1 sm:gap-y-3" : jornadaResponsiva ? "gap-y-1 sm:gap-y-3" : "gap-y-3"} ${navegacao ? "xl:grid-cols-[auto_minmax(0,1fr)_auto]" : ""} ${ampla ? "max-w-7xl" : "max-w-3xl"}`}>
          <div className={`flex min-w-0 flex-col items-start sm:flex-row sm:items-center sm:gap-4 ${cabecalhoCoordenacao ? "max-md:contents gap-0.5 md:gap-4" : cabecalhoConectorMobile ? "max-sm:contents gap-0.5 sm:gap-4" : jornadaResponsiva ? "max-sm:col-span-2 max-sm:row-start-1 gap-0.5 sm:gap-4" : "gap-1.5"}`}>
            <div className={`${cabecalhoCoordenacao ? "max-md:col-start-1 max-md:row-start-1 max-md:h-8 max-md:w-8 max-md:overflow-hidden" : cabecalhoConectorMobile ? "max-sm:col-start-1 max-sm:row-start-1 max-sm:w-[clamp(8.25rem,39vw,9.5rem)]" : jornadaResponsiva ? "w-44 min-[375px]:w-[13.5rem]" : "w-[12.25rem]"} max-w-full shrink-0 ${cabecalhoCoordenacao ? "md:w-[14rem] lg:w-[clamp(14rem,20vw,18rem)]" : "sm:w-[14rem] lg:w-[clamp(14rem,20vw,18rem)]"}`}>
              <img src={marcaCaminhos} alt="Caminhos da Inovação" width={1069} height={176} className={`block h-auto w-full object-contain ${cabecalhoCoordenacao ? "max-md:!h-8 max-md:!w-auto max-md:!max-w-none max-md:object-left" : ""}`} />
            </div>
            <div className={cabecalhoCoordenacao ? "min-w-0 max-md:col-start-2 max-md:row-start-1 max-md:w-full" : cabecalhoConectorMobile ? "min-w-0 max-sm:col-span-2 max-sm:row-start-2 max-sm:w-full" : "min-w-0"}>
            <h1 className={cn("font-brand-condensed font-semibold", cabecalhoCoordenacao ? "max-md:truncate max-md:whitespace-nowrap max-md:text-base max-md:leading-5 md:text-xl" : cabecalhoConectorMobile ? "max-sm:text-base max-sm:whitespace-normal max-sm:leading-tight sm:text-xl" : jornadaResponsiva ? "text-base sm:text-xl text-balance leading-tight" : "text-xl truncate", tituloClassName, cabecalhoCoordenacao ? "max-md:!text-base max-md:!leading-5" : cabecalhoConectorMobile ? "max-sm:!text-base max-sm:!leading-tight" : "")}>
              {titulo}
            </h1>
            {subtitulo ? (
              <p className={cn("truncate text-primary-foreground/75", cabecalhoCoordenacao ? "max-md:hidden" : cabecalhoConectorMobile ? "max-sm:text-[0.625rem] sm:text-xs" : jornadaResponsiva ? "text-[0.625rem] sm:text-xs" : "text-xs", subtituloClassName, cabecalhoConectorMobile ? "max-sm:!mt-0 max-sm:!text-[0.625rem]" : "")}>{subtitulo}</p>
            ) : null}
            {cabecalhoCoordenacao ? <p className="hidden text-xs font-medium text-white max-md:block">Coordenação</p> : null}
            </div>
          </div>
          {navegacao ? <div className={`min-w-0 ${cabecalhoConectorMobile ? "col-span-2 row-start-3" : "col-span-2 row-start-2"} xl:col-span-1 xl:col-start-2 xl:row-start-1`}>{navegacao}</div> : null}
          <div className={`flex shrink-0 items-center gap-2 ${cabecalhoCoordenacao ? "max-md:col-start-3 max-md:row-start-1 max-md:justify-self-end" : cabecalhoConectorMobile ? "max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-self-end" : navegacao ? jornadaResponsiva ? "col-start-2 row-start-1 max-sm:col-span-2 max-sm:row-start-3 max-sm:justify-self-end xl:col-start-3" : "col-start-2 row-start-1 xl:col-start-3" : jornadaResponsiva ? "max-sm:col-span-2 max-sm:row-start-2 max-sm:justify-self-end" : ""}`}>
          <LinkAdministracao className={`border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground ${jornadaResponsiva || cabecalhoConectorMobile || cabecalhoCoordenacao ? "max-md:h-11 max-md:w-11 max-md:justify-center max-md:px-0 max-md:[&_span]:hidden" : ""}`} />
          {menuPerfilAtivo ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                {exibirPerfilCompleto ? (
                  <Button type="button" variant="outline" aria-label="Menu do perfil" className="tap flex h-11 max-w-[min(17rem,62vw)] shrink-0 items-center gap-2 rounded-full border border-white/70 bg-white px-2.5 text-brand-dark shadow-sm hover:bg-white/90">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {iniciaisPerfil || <UserRound className="h-4 w-4" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 text-left leading-tight">
                      <span className="block whitespace-nowrap text-xs font-semibold">{nomeBotaoPerfil || "Meu perfil"}</span>
                      <span className="block text-[0.68rem] font-medium text-muted-foreground">{pontos.toLocaleString("pt-BR")} pts</span>
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button type="button" variant="outline" aria-label="Menu do perfil" className={`tap grid shrink-0 place-items-center rounded-full border border-primary-foreground/25 bg-primary-foreground/10 p-0 text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground ${cabecalhoCoordenacao ? "h-11 w-11 md:h-9 md:w-9" : jornadaResponsiva ? "h-11 w-11 sm:h-9 sm:w-9" : "h-9 w-9"}`}>
                    <UserRound className="h-4 w-4" />
                  </Button>
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="max-w-full whitespace-normal">
                  <span className="block break-words text-sm">{nomePerfil || "Meu perfil"}</span>
                  <span className="mt-1 block font-normal text-muted-foreground">{pontos.toLocaleString("pt-BR")} pts</span>
                </DropdownMenuLabel>
                <DropdownMenuItem asChild><Link to="/perfil"><UserRound /> Meu perfil</Link></DropdownMenuItem>
                <DropdownMenuItem asChild className="min-h-11 sm:min-h-0"><Link to="/wiki"><BookOpen aria-hidden="true" /> Wiki da Inovação</Link></DropdownMenuItem>
                <ItemReportarProblema />
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={saindo} className="text-destructive focus:text-destructive" onSelect={(evento) => { evento.preventDefault(); void encerrarSessao(); }}>
                  <LogOut /> {saindo ? "Saindo…" : "Sair"}
                </DropdownMenuItem>
                {erroSaida ? <p role="alert" className="px-2 py-1.5 text-xs text-destructive">{erroSaida}</p> : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : exibirPerfilCompleto ? (
            <Link
              to="/perfil"
              className="tap flex shrink-0 items-center gap-2 rounded-full border border-border/70 bg-surface/70 py-1.5 pl-2 pr-3"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/30 text-xs font-bold">
                  {iniciaisPerfil || <UserRound className="h-4 w-4" aria-hidden="true" />}
              </span>
              <span className="text-left leading-tight">
                <span className="block whitespace-nowrap text-[0.68rem] font-semibold">{nomeBotaoPerfil || "Meu perfil"}</span>
                <span className="block text-[0.6rem] text-muted-foreground">{pontos.toLocaleString("pt-BR")} pts</span>
              </span>
            </Link>
          ) : (
            <Link to="/perfil" aria-label="Meu perfil" className={`tap grid shrink-0 place-items-center rounded-full border border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground transition-colors hover:bg-primary-foreground/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground ${jornadaResponsiva ? "h-11 w-11 sm:h-9 sm:w-9" : "h-9 w-9"}`}>
              <UserRound className="h-4 w-4" />
            </Link>
          )}
          </div>
        </div>
      </header>
      <main className={`mx-auto ${jornadaResponsiva ? "w-full min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7" : "px-4 py-5"} ${ampla ? "max-w-7xl" : "max-w-3xl"}`}>
        <div className={cabecalhoCoordenacao
          ? voltarSomenteMobile ? "mb-4 md:hidden" : "hidden"
          : voltarSomenteMobile ? "mb-4 md:hidden" : "mb-4"}>
          <Button type="button" variant="outline" aria-label="Voltar" className="min-h-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={voltar}>
            <ArrowLeft aria-hidden="true" />
            Voltar
          </Button>
        </div>
        {children}
      </main>
      <BottomNav compacta={jornadaResponsiva} />
    </div>
  );
}
