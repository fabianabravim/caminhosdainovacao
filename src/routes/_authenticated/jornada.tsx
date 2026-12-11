import { useState } from "react";
import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, CheckCircle2, Compass, FileClock, LogOut, MapPinned, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MapaNucleosTerritorios } from "@/components/territorio/MapaNucleosTerritorios";
import { MinhasAtividades } from "@/components/jornada/MinhasAtividades";
import { ProgressoNucleo } from "@/components/jornada/ProgressoNucleo";
import { RegistroAtividadeProvider } from "@/components/jornada/RegistroAtividade";
import { Button } from "@/components/ui/button";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { movimentosApresentacao } from "@/data/movimentos.apresentacao";
import { tipoAtividadeMap, statusAtividadeLabel, estiloStatusAtividade } from "@/data/atividades.config";
import { nucleoMap } from "@/data/nucleos";
import { supabase } from "@/integrations/supabase/client";
import rioDoce from "@/assets/rio-doce.jpg";

export const Route = createFileRoute("/_authenticated/jornada")({
  head: () => ({ meta: [
    { title: "Visão geral — ROTA da Inovação" },
    { name: "description", content: "Acompanhe suas atividades e seu Núcleo Territorial e conheça os quatro movimentos da ROTA da Inovação." },
    { property: "og:title", content: "Visão geral — ROTA da Inovação" },
    { property: "og:description", content: "Quatro movimentos. Muitos caminhos. Reconhecer, Ouvir, Traduzir e Articular no território capixaba." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: JornadaPage,
});

type AbaId = "visao" | "atividades" | "nucleo";
const abas: { id: AbaId; rotulo: string }[] = [
  { id: "visao", rotulo: "Visão geral" }, { id: "atividades", rotulo: "Atividades" },
  { id: "nucleo", rotulo: "Meu Núcleo" },
];

function JornadaPage() {
  return (
    <MeuNucleoProvider>
      <RegistroAtividadeProvider>
        <JornadaExperiencia />
      </RegistroAtividadeProvider>
    </MeuNucleoProvider>
  );
}

function JornadaExperiencia() {
  const [aba, setAba] = useState<AbaId>("visao");
  const { perfil, nucleoId } = useMeuNucleo();
  const mostrarAbas = perfil.perfil !== "COORDENACAO" && Boolean(nucleoMap[nucleoId]);
  function selecionarAba(id: AbaId) {
    setAba(id);
    // No celular, o destino começa abaixo do cabeçalho, sem herdar a rolagem da aba anterior.
    if (window.matchMedia("(max-width: 639px)").matches) window.scrollTo({ top: 0, behavior: "instant" });
  }
  return (
    <AppShell titulo="ROTA da Inovação" subtitulo={<SubtituloPapel />} mostrarPontos={false} ampla jornadaResponsiva navegacao={mostrarAbas ? (
      <nav aria-label="Seções da Jornada" className="min-w-0">
        <ul className="flex items-center gap-x-2 max-sm:overflow-x-auto sm:flex-wrap sm:justify-center sm:gap-x-8 sm:gap-y-1 lg:flex-nowrap lg:gap-x-12">
          {abas.map((item) => (
            <li key={item.id} className="min-w-0 shrink-0 max-sm:min-w-min max-sm:flex-[1_0_0px]">
              <Button
                type="button"
                variant="ghost"
                onClick={() => selecionarAba(item.id)}
                aria-current={aba === item.id ? "page" : undefined}
                className={`h-11 min-w-11 rounded-none border-b-2 bg-transparent px-0 text-xs hover:bg-transparent hover:text-primary-foreground focus-visible:ring-secondary max-sm:w-full max-sm:focus-visible:ring-inset sm:h-10 sm:min-w-0 sm:text-sm ${aba === item.id ? "border-secondary font-semibold text-primary-foreground" : "border-transparent font-normal text-secondary"}`}
              >
                {item.rotulo}
              </Button>
            </li>
          ))}
        </ul>
      </nav>
    ) : undefined}>
      <JornadaConteudo aba={aba} setAba={selecionarAba} />
    </AppShell>
  );
}

function SubtituloPapel() {
  const { perfil } = useMeuNucleo();
  return <>{perfil.perfil === "ADMINISTRADOR" ? "Administração" : perfil.perfil === "COORDENACAO" ? "Área da Coordenação" : <span className="max-sm:sr-only">Área do Conector</span>}</>;
}

function JornadaConteudo({ aba, setAba }: { aba: AbaId; setAba: (aba: AbaId) => void }) {
  const { participante, nucleoId, perfil } = useMeuNucleo();
  const navigate = useNavigate({ from: "/jornada" });
  const queryClient = useQueryClient();
  const nucleo = nucleoMap[nucleoId];
  if (perfil.perfil === "ADMINISTRADOR") return <Navigate to="/admin" replace />;
  // Coordenação tem atuação transversal: usa a área própria, sem depender de Núcleo.
  if (perfil.perfil === "COORDENACAO") return <Navigate to="/coordenacao" replace />;
  if (!nucleo) return <p className="panel rounded-lg p-6 text-sm text-muted-foreground">Este perfil não possui um Núcleo Territorial vinculado. Use a Administração para gerenciar a plataforma.</p>;

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      {aba === "visao" ? <section className="relative min-h-60 overflow-hidden rounded-lg bg-brand-dark text-primary-foreground shadow-xl shadow-primary/10 sm:min-h-64">
        <img src={rioDoce} alt="Paisagem do território capixaba" className="absolute inset-0 h-full w-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--brand-dark)_0%,color-mix(in_oklab,var(--brand-dark)_84%,transparent)_52%,color-mix(in_oklab,var(--brand-dark)_25%,transparent))]" />
        <div className="topo-lines absolute inset-0 opacity-40" />
        <div className="relative grid min-h-60 grid-cols-[minmax(0,1fr)_auto] items-start gap-4 p-5 sm:min-h-64 sm:p-7">
          <div className="min-w-0 self-center">
            {perfil.demonstrativo ? <span className="mb-4 inline-flex rounded-full border border-energy/35 bg-energy/15 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-energy">Ambiente de demonstração</span> : null}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-energy">Sua Jornada continua por aqui</p>
            <h2 className="mt-2 font-brand text-3xl font-semibold sm:text-4xl">Olá, {participante.nome.split(" ")[0]}!</h2>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-primary-foreground/75">
              <span className="inline-flex items-center gap-1.5"><MapPinned className="h-4 w-4 text-energy" /> {nucleo ? `Núcleo ${nucleo.nome}` : "Atuação transversal"}</span>
              <span className="inline-flex items-center gap-1.5"><User className="h-4 w-4 text-energy" /> {participante.papel}</span>
            </div>
            <p className="mt-5 max-w-md text-sm italic leading-relaxed text-primary-foreground/68">“Cada registro ajuda a revelar o que move a inovação no seu território.”</p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Link to="/perfil" aria-label="Meu perfil" className="tap rounded-full border border-primary-foreground/20 bg-primary-foreground/10 p-2.5 text-primary-foreground"><User className="h-4 w-4" /></Link>
            <Button type="button" variant="ghost" size="icon" aria-label="Sair" className="rounded-full border border-primary-foreground/20 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground" onClick={async () => { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); await navigate({ to: "/entrar", replace: true }); }}><LogOut className="h-4 w-4" /></Button>
          </div>
        </div>
      </section> : null}

      {aba === "visao" ? <VisaoGeral irPara={setAba} /> : null}
      {aba === "atividades" ? <MinhasAtividades /> : null}
      {aba === "nucleo" ? <MeuNucleo /> : null}
    </div>
  );
}

function VisaoGeral({ irPara }: { irPara: (aba: AbaId) => void }) {
  const { atividades, conectoresNucleo, nucleoId, perfil } = useMeuNucleo();
  const doNucleo = atividades.filter((atividade) => !atividade.demonstrativo);
  const minhas = doNucleo.filter((atividade) => atividade.conectorId === perfil.userId);
  const emAnalise = minhas.filter((atividade) => atividade.status === "em_validacao").length;
  const aprovadas = minhas.filter((atividade) => atividade.status === "aprovada").length;
  const ajustesPessoais = minhas.filter((atividade) => atividade.status === "ajustes_solicitados").length;
  const emAnaliseNoNucleo = doNucleo.filter((atividade) => atividade.status === "em_validacao").length;
  const ajustesNoNucleo = doNucleo.filter((atividade) => atividade.status === "ajustes_solicitados").length;
  const missoesEmAnalise = new Set(
    doNucleo
      .filter((atividade) => atividade.status === "em_validacao" && atividade.fonteContribuicao)
      .map((atividade) => atividade.missaoId ?? atividade.missoesRelacionadas[0])
      .filter(Boolean),
  ).size;

  return (
    <div className="min-w-0 space-y-7">
      <TrilhaJornada />

      <section>
        <CabecalhoSecao titulo="Minha atuação" texto="Atividades registradas por você no território." />
        <div className="mt-3 grid gap-3 min-[375px]:grid-cols-2 sm:grid-cols-3">
          <ResumoItem valor={minhas.length} rotulo="Atividades registradas" Icon={Compass} />
          <ResumoItem valor={emAnalise} rotulo="Em análise" Icon={FileClock} />
          <ResumoItem valor={aprovadas} rotulo="Aprovadas" Icon={CheckCircle2} />
        </div>
      </section>

      <section className="panel rounded-lg p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">O que precisa de atenção</h3>
          <AlertCircle aria-hidden="true" className="h-5 w-5 text-energy" />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Pendências pessoais</h4>
            <Pendencia valor={emAnalise} texto="Atividades em análise" />
            <Pendencia valor={ajustesPessoais} texto="Atividades com ajustes solicitados" />
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Pendências territoriais</h4>
            <Pendencia valor={emAnaliseNoNucleo} texto="Atividades do Núcleo em análise" />
            <Pendencia valor={missoesEmAnalise} texto="Missões com atividades em análise" />
            <Pendencia valor={ajustesNoNucleo} texto="Atividades do Núcleo com ajustes solicitados" />
          </div>
        </div>
      </section>

      <section className="panel overflow-hidden rounded-lg">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4">
          <CabecalhoSecao titulo="Atividades recentes" texto="Seus últimos registros no território." compacto />
          <Button variant="ghost" onClick={() => irPara("atividades")} className="h-auto shrink-0 p-0 text-xs text-primary">Ver todas <ArrowRight /></Button>
        </div>
        {minhas.length ? (
          <ul className="divide-y divide-border/60">
            {minhas.slice(0, 4).map((atividade) => (
              <li key={atividade.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{atividade.titulo}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    {tipoAtividadeMap[atividade.tipoId]?.rotulo ?? "Atividade"} · {atividade.data ? new Date(atividade.data + "T12:00:00").toLocaleDateString("pt-BR") : "—"}
                  </p>
                </div>
                <span className={`h-fit max-w-28 rounded-full border px-2 py-0.5 text-center text-[0.62rem] font-semibold sm:max-w-none ${estiloStatusAtividade[atividade.status]}`}>
                  {statusAtividadeLabel[atividade.status]}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nenhuma atividade registrada ainda.</p>}
      </section>

      <section className="relative overflow-hidden rounded-lg bg-brand-dark p-5 text-primary-foreground">
        <div className="topo-lines absolute inset-0 opacity-35" />
        <div className="relative">
          <h3 className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-energy">Meu Núcleo Territorial</h3>
          <p className="mt-2 text-xl font-semibold">Núcleo {nucleoMap[nucleoId]?.nome}</p>
          <p className="mt-2 text-sm text-primary-foreground/70">{conectoresNucleo.length} {conectoresNucleo.length === 1 ? "Conector" : "Conectores"} atuando neste território</p>
          <Button variant="ghost" onClick={() => irPara("nucleo")} className="mt-3.5 h-auto p-0 text-xs text-energy hover:bg-transparent hover:text-primary-foreground">Ver meu Núcleo <ArrowRight /></Button>
        </div>
      </section>

    </div>
  );
}

function TrilhaJornada() {
  return (
    <section className="panel relative overflow-hidden rounded-lg p-5 sm:p-6">
      <div className="topo-lines absolute inset-0 opacity-35" />
      <div className="relative">
        <h3 className="text-xl font-semibold">Sua Jornada na ROTA</h3>
        <div className="relative mt-5 grid gap-x-4 gap-y-5 md:grid-cols-4">
          <div className="route-line absolute left-[11%] right-[11%] top-6 hidden h-0.5 md:block" />
          {movimentosApresentacao.map((movimento, index) => {
            const { Icon } = movimento;
            return (
              <div key={movimento.id} className="relative grid min-w-0 grid-cols-[3rem_minmax(0,1fr)] items-start gap-3 md:block">
                <span tabIndex={0} aria-label={`Movimento ${movimento.nome}`} className="relative z-10 grid h-12 w-12 place-items-center rounded-full border border-brand-primary/35 bg-surface text-brand-primary outline-none motion-safe:transition-[background-color,border-color,box-shadow] motion-safe:duration-200 [@media(hover:hover)]:hover:border-energy [@media(hover:hover)]:hover:bg-energy [@media(hover:hover)]:hover:text-brand-dark focus-visible:border-energy focus-visible:bg-energy focus-visible:text-brand-dark focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"><Icon className="h-5 w-5" /></span>
                <div className="min-w-0 md:mt-3">
                  <p className="text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">0{index + 1}</p>
                  <p className="text-xs font-semibold uppercase">{movimento.nome}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{movimento.descricao}</p>
                </div>
              </div>
            );
          })}
        </div>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/missoes">Ver missões <ArrowRight /></Link>
        </Button>
      </div>
    </section>
  );
}

function ResumoItem({ valor, rotulo, Icon }: { valor: number; rotulo: string; Icon: typeof Compass }) { return <div className="panel min-w-0 rounded-lg border-l-4 border-l-primary/35 p-4"><Icon className="h-5 w-5 text-primary" /><strong className="mt-5 block font-brand-condensed text-3xl">{valor}</strong><span className="text-xs text-muted-foreground">{rotulo}</span></div>; }
function Pendencia({ valor, texto }: { valor: number; texto: string }) { return <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-3 rounded-md bg-secondary/70 px-3 py-2.5"><strong className="grid h-8 w-8 place-items-center rounded-full bg-surface text-sm text-primary">{valor}</strong><span className="text-xs text-muted-foreground">{texto}</span></div>; }
function CabecalhoSecao({ titulo, texto, compacto = false }: { titulo: string; texto: string; compacto?: boolean }) { return <div className="min-w-0"><h3 className={`${compacto ? "text-base" : "text-lg"} font-semibold`}>{titulo}</h3><p className="mt-0.5 text-sm text-muted-foreground">{texto}</p></div>; }

function MeuNucleo() {
  const { atividades, nucleoId, conectoresNucleo } = useMeuNucleo();
  const nucleo = nucleoMap[nucleoId];
  const recentes = atividades.filter((atividade) => !atividade.demonstrativo).slice(0, 5);
  if (!nucleo) return null;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-lg bg-brand-dark p-5 text-primary-foreground">
        <div className="topo-lines absolute inset-0 opacity-35" />
        <div className="relative">
          <p className="text-[0.62rem] uppercase tracking-[0.18em] text-energy">Meu Núcleo</p>
          <h3 className="mt-2 text-2xl font-semibold">Núcleo {nucleo.nome}</h3>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {conectoresNucleo.map((conector) => (
              <div key={conector.id} className="flex items-center gap-3 rounded-md border border-primary-foreground/15 bg-primary-foreground/8 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-energy/15 text-sm font-semibold text-energy">{conector.iniciais}</span>
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{conector.nome}</p>
                  <p className="text-xs text-primary-foreground/70">{conector.papel}{conector.demonstrativo ? " · Perfil demonstrativo" : ""}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="panel overflow-hidden rounded-lg">
        <div className="border-b border-border px-5 py-4">
          <h3 className="font-semibold">Mapa do território</h3>
          <p className="mt-1 text-sm text-muted-foreground">Seu Núcleo em destaque sobre a geometria oficial do Espírito Santo.</p>
        </div>
        <MapaNucleosTerritorios nucleoVinculado={nucleoId} />
        <p className="pb-4 text-center text-[0.58rem] uppercase tracking-[0.1em] text-muted-foreground">Fonte cartográfica: GEOBASES / IDAF</p>
      </div>
      <ProgressoNucleo />
      <section>
        <CabecalhoSecao titulo="Atividades recentes do Núcleo" texto="Registros dos Conectores deste território." />
        {recentes.length ? (
          <ul className="panel mt-3 divide-y divide-border rounded-lg">
            {recentes.map((atividade) => (
              <li key={atividade.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 p-4">
                <span className="truncate text-sm font-medium">{atividade.titulo}</span>
                <span className="text-xs text-muted-foreground">{atividade.municipio || "Território"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="panel mt-3 rounded-lg p-5 text-sm text-muted-foreground">As atividades registradas aparecerão aqui.</p>}
      </section>
    </div>
  );
}
