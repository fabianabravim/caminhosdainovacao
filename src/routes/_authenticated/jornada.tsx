import { useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, MapPinned, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MapaNucleosTerritorios } from "@/components/territorio/MapaNucleosTerritorios";
import { NucleoNome } from "@/components/territorio/NucleoNome";
import { MinhasAtividades } from "@/components/jornada/MinhasAtividades";
import { AtividadesRecentesAtuacao, CabecalhoSecao, ResumoMinhaAtuacao } from "@/components/jornada/MinhaAtuacao";
import { useAtuacaoConector } from "@/hooks/use-atuacao-conector";
import { ProgressoNucleo } from "@/components/jornada/ProgressoNucleo";
import { RegistroAtividadeProvider } from "@/components/jornada/RegistroAtividade";
import { NavegacaoJornada, type AbaJornadaId } from "@/components/NavegacaoPrincipal";
import { Button } from "@/components/ui/button";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { movimentosApresentacao } from "@/data/movimentos.apresentacao";
import { nomeNucleoExibicao, nucleoMap } from "@/data/nucleos";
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
  const [aba, setAba] = useState<AbaJornadaId>("visao");
  const { perfil, nucleoId, abrangenciaGlobalTeste } = useMeuNucleo();
  const mostrarAbas = perfil.perfil !== "COORDENACAO" && (Boolean(nucleoId) || abrangenciaGlobalTeste);
  function selecionarAba(id: AbaJornadaId) {
    setAba(id);
    // No celular, o destino começa abaixo do cabeçalho, sem herdar a rolagem da aba anterior.
    if (window.matchMedia("(max-width: 639px)").matches) window.scrollTo({ top: 0, behavior: "instant" });
  }
  return (
    <AppShell titulo="ROTA da Inovação" subtitulo={<SubtituloPapel />} mostrarPontos ampla jornadaResponsiva navegacao={mostrarAbas ? (
      <NavegacaoJornada aba={aba} aoSelecionarAba={selecionarAba} />
    ) : undefined}>
      <JornadaConteudo aba={aba} setAba={selecionarAba} />
    </AppShell>
  );
}

function SubtituloPapel() {
  const { perfil } = useMeuNucleo();
  return <>{perfil.perfil === "ADMINISTRADOR" ? "Administração" : perfil.perfil === "COORDENACAO" ? "Área da Coordenação" : <span className="max-sm:sr-only">Área do Conector</span>}</>;
}

function JornadaConteudo({ aba, setAba }: { aba: AbaJornadaId; setAba: (aba: AbaJornadaId) => void }) {
  const { participante, nucleoId, nomeNucleoBanco, perfil, abrangenciaGlobalTeste } = useMeuNucleo();
  const nucleo = nucleoMap[nucleoId];
  const nomeNucleo = nomeNucleoExibicao(nucleoId, nomeNucleoBanco);
  if (perfil.perfil === "ADMINISTRADOR") return <Navigate to="/admin" replace />;
  // Coordenação tem atuação transversal: usa a área própria, sem depender de Núcleo.
  if (perfil.perfil === "COORDENACAO") return <Navigate to="/coordenacao" replace />;
  if (!nucleoId && !abrangenciaGlobalTeste) return <p className="panel rounded-lg p-6 text-sm text-muted-foreground">Este perfil não possui um Núcleo Territorial vinculado. Use a Administração para gerenciar a plataforma.</p>;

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
        </div>
      </section> : null}

      {aba === "visao" ? <VisaoGeral irPara={setAba} nucleoId={nucleoId} nomeNucleoBanco={nomeNucleoBanco} /> : null}
      {aba === "atividades" ? <MinhasAtividades /> : null}
      {aba === "nucleo" ? <MeuNucleo /> : null}
    </div>
  );
}

function VisaoGeral({ irPara, nucleoId, nomeNucleoBanco }: { irPara: (aba: AbaJornadaId) => void; nucleoId: string; nomeNucleoBanco?: string | null | undefined }) {
  const { atividades, conectoresNucleo } = useMeuNucleo();
  const doNucleo = atividades.filter((atividade) => !atividade.demonstrativo);
  // Minha atuação: registros do próprio autor em atividades, Ambientes, Suporte e Ouvir.
  const atuacao = useAtuacaoConector();
  const emAnalise = atuacao.emAnalise;
  const ajustesPessoais = atuacao.ajustes;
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

      <ResumoMinhaAtuacao registradas={atuacao.registradas} emAnalise={atuacao.emAnalise} aprovadas={atuacao.aprovadas} erroOuvir={atuacao.erroOuvir} />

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

      <AtividadesRecentesAtuacao registros={atuacao.registros} aoVerTodas={() => irPara("atividades")} />

      <section className="relative overflow-hidden rounded-lg bg-brand-dark p-5 text-primary-foreground">
        <div className="topo-lines absolute inset-0 opacity-35" />
        <div className="relative">
          <h3 className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-energy">Meu Núcleo Territorial</h3>
          <p className="mt-2 text-xl font-semibold"><NucleoNome nucleoId={nucleoId} nomeBanco={nomeNucleoBanco} /></p>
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

function Pendencia({ valor, texto }: { valor: number; texto: string }) { return <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-3 rounded-md bg-secondary/70 px-3 py-2.5"><strong className="grid h-8 w-8 place-items-center rounded-full bg-surface text-sm text-primary">{valor}</strong><span className="text-xs text-muted-foreground">{texto}</span></div>; }

function MeuNucleo() {
  const { atividades, nucleoId, nomeNucleoBanco, conectoresNucleo, abrangenciaGlobalTeste } = useMeuNucleo();
  const nucleo = nucleoMap[nucleoId];
  if (abrangenciaGlobalTeste) return <section className="panel rounded-lg p-5 sm:p-6"><h2 className="text-lg font-semibold">Meu Núcleo Territorial</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">Esta conta de teste não está vinculada a um Núcleo Territorial. Os registros feitos neste perfil são individuais, permanecem isolados e não aparecem nos indicadores oficiais.</p></section>;
  const recentes = atividades.filter((atividade) => !atividade.demonstrativo).slice(0, 5);
  if (!nucleoId) return <section className="panel rounded-lg p-5"><h2 className="text-lg font-semibold">Meu Núcleo Territorial</h2><p className="mt-2 text-sm text-muted-foreground">Este perfil não possui vínculo com um Núcleo.</p></section>;
  if (!nucleo) return <section className="panel rounded-lg p-5"><h2 className="text-lg font-semibold">Núcleo {nomeNucleoExibicao(nucleoId, nomeNucleoBanco)}</h2><p className="mt-2 text-sm text-muted-foreground">Os detalhes territoriais deste Núcleo ainda não estão disponíveis nesta versão.</p></section>;

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-lg bg-brand-dark p-5 text-primary-foreground">
        <div className="topo-lines absolute inset-0 opacity-35" />
        <div className="relative">
          <p className="text-[0.62rem] uppercase tracking-[0.18em] text-energy">Meu Núcleo</p>
          <h3 className="mt-2 text-2xl font-semibold"><NucleoNome nucleoId={nucleoId} nomeBanco={nomeNucleoBanco} semVinculo="Núcleo não identificado" /></h3>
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
        <CabecalhoSecao titulo="Atividades recentes do Núcleo" texto="Atividades registradas pelos Conectores deste território." />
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
