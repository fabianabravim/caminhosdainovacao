import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { HomeSections } from "@/components/home-institutional/HomeSections";
import { MapaVivo } from "@/components/home-institutional/MapaVivo";
import { ModoApresentacao } from "@/components/home-institutional/ModoApresentacao";
import { TerritoriosSection } from "@/components/home-institutional/TerritoriosSection";
import { nucleoMap } from "@/components/home-institutional/nucleos";
import { useHeroMapInteraction } from "@/components/home-institutional/useHeroMapInteraction";
import { Button } from "@/components/ui/button";
import litoral from "@/assets/home-institutional/litoral.jpg";
import "@/components/home-institutional/home.css";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Caminhos da Inovação — Território capixaba" },
      {
        name: "description",
        content:
          "Pessoas, inovação e território conectados em uma jornada por todo o Espírito Santo.",
      },
      {
        property: "og:title",
        content: "Caminhos da Inovação — A inovação capixaba está em movimento",
      },
      {
        property: "og:description",
        content: "Reconhecer. Ouvir. Traduzir. Articular.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const exploracaoRef = useRef<HTMLElement>(null);
  const { popup, selecionado, alterarHover, selecionarNucleo, manterPopup, fechar } = useHeroMapInteraction();
  const mapaRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(false);
  const [apresentacao, setApresentacao] = useState(false);
  useEffect(() => {
    if (!popup && !selecionado) return;
    const fecharFora = (event: PointerEvent) => {
      if (event.target instanceof Node && !mapaRef.current?.contains(event.target)) fechar();
    };
    document.addEventListener("pointerdown", fecharFora);
    return () => document.removeEventListener("pointerdown", fecharFora);
  }, [popup, selecionado, fechar]);

  function explorarNucleo(nucleoId: string) {
    const scrollOptions: ScrollIntoViewOptions = {
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    };

    void navigate({
      to: "/",
      hash: "territorios",
      search: { nucleo: nucleoId },
      resetScroll: false,
      hashScrollIntoView: scrollOptions,
    });
  }

  useEffect(() => {
    const sectionId = window.location.hash.slice(1);
    if (!["sobre", "inovacao", "potencialidades", "territorios"].includes(sectionId)) return;

    let cancelled = false;
    let frame = 0;
    // Font loading can move this anchor after the browser's initial hash scroll.
    void document.fonts.ready.then(() => {
      if (cancelled) return;
      frame = window.requestAnimationFrame(() => {
        if (
          !cancelled &&
          window.location.pathname === "/" &&
          window.location.hash === `#${sectionId}`
        ) {
          document
            .getElementById(sectionId)
            ?.scrollIntoView({ behavior: "instant", block: "start" });
        }
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, []);

  function explorarMapa() {
    setZoom(true);
    window.setTimeout(() => {
      exploracaoRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
      window.setTimeout(() => setZoom(false), 650);
    }, 450);
  }
  return (
    <SiteLayout headerVariant="home" onHomePresentation={() => setApresentacao(true)}>
      {apresentacao && <ModoApresentacao onSair={() => setApresentacao(false)} />}
      <section
        id="inicio"
        className="relative min-h-[760px] overflow-hidden bg-[var(--brand-dark)] pt-[4.5rem] text-primary-foreground lg:min-h-[820px]"
      >
        <img
          src={litoral}
          alt="Paisagem do litoral do Espírito Santo"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div className="home-hero-photo-overlay absolute inset-0" />
        <div className="topo-lines absolute inset-0 opacity-45" />
        <div className="home-hero-grid relative mx-auto grid min-h-[688px] max-w-7xl items-center gap-4 px-5 py-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(28rem,1.05fr)] lg:py-16">
          <div className="z-10 max-w-2xl">
            <p className="flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[color:var(--energy)]">
              <span className="h-px w-8 bg-[var(--energy)]" /> Espírito Santo em movimento
            </p>
            <h1 className="mt-5 font-brand text-5xl font-semibold leading-[0.98] sm:text-6xl lg:text-7xl">
              Territórios que conectam pessoas, ideias e futuro.
            </h1>
            <p className="home-description mt-6 max-w-xl text-base leading-relaxed text-primary-foreground/82 sm:text-lg">
              O Caminhos da Inovação percorre o Espírito Santo para revelar atores, iniciativas,
              vocações e oportunidades que fortalecem o ecossistema capixaba.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="home-hero-access">
                <Link to="/entrar">
                  Entrar na ROTA <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
              <Button
                onClick={explorarMapa}
                variant="outline"
                size="lg"
                className="h-12 rounded-full border-primary-foreground/35 bg-primary-foreground/8 px-7 text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
              >
                Explorar os territórios <ArrowDown />
              </Button>
            </div>
          </div>

          <div
            ref={mapaRef}
            className="home-hero-map-frame relative mx-auto w-full max-w-[610px]"
            style={{ aspectRatio: "0.79" }}
          >
            <div className="absolute inset-0 rounded-full bg-primary-foreground/5 blur-3xl" />
            <div
              className={`relative h-full w-full origin-center transition-transform duration-[900ms] ease-out ${zoom ? "scale-[1.16]" : "scale-100"}`}
            >
              <MapaVivo
                conexoes={[]}
                selecionado={selecionado}
                onSelecionar={selecionarNucleo}
                onHover={(id) => {
                  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) alterarHover(id);
                }}
                pontosTerritoriais
                labels
                heroLabels
                divisoesHero
                className="home-hero-map"
                destaque="serra"
              />
            </div>
            <p className="absolute bottom-2 right-2 text-[0.55rem] uppercase tracking-[0.12em] text-primary-foreground/55">
              Fonte cartográfica: GEOBASES / IDAF
            </p>
            {popup ? (
              <NucleoTooltip
                nucleoId={popup}
                mapaRef={mapaRef}
                onExplore={explorarNucleo}
                onPointerEnter={() => manterPopup(popup)}
                onPointerLeave={() => alterarHover(null)}
              />
            ) : null}
          </div>
        </div>
        <div className="home-hero-stats relative border-y border-primary-foreground/15 bg-[var(--brand-dark)]/80 backdrop-blur-xl">
          <div className="home-hero-stats-grid mx-auto grid max-w-7xl grid-cols-2 px-5 sm:grid-cols-4">
            <Stat valor="14" label="Núcleos de Inovação" />
            <Stat valor="28" label="Conectores" />
            <Stat valor="ES" label="Espírito Santo" />
            <Stat valor="+" label="Inteligência territorial" />
          </div>
        </div>
      </section>

      <HomeSections territorialSection={<TerritoriosSection sectionRef={exploracaoRef} />} />
    </SiteLayout>
  );
}
function Stat({ valor, label }: { valor: string; label: string }) {
  return (
    <div className="border-primary-foreground/15 px-4 py-5 odd:border-r sm:border-r sm:last:border-r-0">
      <strong className="font-brand-condensed text-3xl font-semibold text-primary-foreground">
        {valor}
      </strong>
      <span className="mt-1 block text-[0.6rem] font-semibold uppercase leading-relaxed tracking-[0.12em] text-primary-foreground/65">
        {label}
      </span>
    </div>
  );
}

function NucleoTooltip({
  nucleoId,
  mapaRef,
  light = false,
  onExplore,
  onPointerEnter,
  onPointerLeave,
}: {
  nucleoId: string;
  mapaRef: RefObject<HTMLDivElement | null>;
  light?: boolean;
  onExplore?: (nucleoId: string) => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}) {
  const nucleo = nucleoMap[nucleoId];
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [posicao, setPosicao] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const atualizar = () => {
      const frame = mapaRef.current, tooltip = tooltipRef.current;
      const svg = frame?.querySelector<SVGSVGElement>(".home-hero-map");
      const matrix = svg?.getScreenCTM();
      if (!frame || !tooltip || !svg || !matrix || !nucleo) return;
      const frameRect = frame.getBoundingClientRect();
      const heroRect = document.getElementById("inicio")?.getBoundingClientRect();
      const marker = new DOMPoint(nucleo.x, nucleo.y).matrixTransform(matrix);
      const width = tooltip.offsetWidth, height = tooltip.offsetHeight, margem = 12, gap = 16;
      const minX = margem, maxX = Math.max(minX, window.innerWidth - width - margem);
      const minY = Math.max(margem, Math.min(80, window.innerHeight - height - margem), heroRect?.top ?? margem);
      const maxY = Math.max(minY, Math.min(window.innerHeight - height - margem, (heroRect?.bottom ?? window.innerHeight) - height - margem));
      const alvos = [...svg.querySelectorAll<SVGGraphicsElement>('.hero-map-label, g[role="button"] > circle:first-child')]
        .map((element) => element.getBoundingClientRect());
      const abaixo = { x: marker.x - width / 2, y: marker.y + gap };
      const acima = { x: marker.x - width / 2, y: marker.y - height - gap };
      const esquerda = { x: marker.x - width - gap, y: marker.y - height / 2 };
      const direita = { x: marker.x + gap, y: marker.y - height / 2 };
      const norte = nucleo.y < 320;
      const opcoes = norte ? [abaixo, direita, esquerda, acima] : [acima, esquerda, direita, abaixo];
      const candidatos = opcoes.map((opcao, ordem) => {
        const x = Math.max(minX, Math.min(maxX, opcao.x));
        const y = Math.max(minY, Math.min(maxY, opcao.y));
        const sobreposicao = alvos.reduce((total, alvo) => total + Math.max(0, Math.min(x + width, alvo.right + 4) - Math.max(x, alvo.left - 4)) * Math.max(0, Math.min(y + height, alvo.bottom + 4) - Math.max(y, alvo.top - 4)), 0);
        return { x, y, custo: sobreposicao * 10 + (Math.abs(x - opcao.x) + Math.abs(y - opcao.y)) * 8 + ordem * 20 };
      });
      const melhor = candidatos.reduce((a, b) => a.custo <= b.custo ? a : b);
      setPosicao({ left: melhor.x - frameRect.left, top: melhor.y - frameRect.top });
    };
    atualizar();
    window.addEventListener("resize", atualizar);
    window.addEventListener("scroll", atualizar, true);
    return () => { window.removeEventListener("resize", atualizar); window.removeEventListener("scroll", atualizar, true); };
  }, [mapaRef, nucleo]);
  if (!nucleo) return null;
  return (
    <div
      ref={tooltipRef}
      data-home-map-tooltip={nucleoId}
      style={{ left: posicao?.left ?? 0, top: posicao?.top ?? 0, visibility: posicao ? "visible" : "hidden" }}
      className={`absolute z-20 w-[min(16rem,calc(100vw-1.5rem))] rounded-md border p-4 shadow-2xl backdrop-blur-xl ${light ? "border-primary/20 bg-[var(--paper)]/95 text-[color:var(--paper-foreground)]" : "border-primary-foreground/20 bg-[var(--brand-dark)]/92 text-primary-foreground"}`}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
      onFocus={onPointerEnter}
      onBlur={onPointerLeave}
    >
      <p
        className={`text-[0.58rem] font-semibold uppercase tracking-[0.18em] ${light ? "text-[color:var(--violet-mid)]" : "text-[color:var(--energy)]"}`}
      >
        Núcleo {nucleo.nome}
      </p>
      <p
        className={`mt-2 text-xs leading-relaxed ${light ? "text-[color:var(--paper-muted)]" : "text-primary-foreground/70"}`}
      >
        {nucleo.destaque}
      </p>
      <button
        type="button"
        onClick={() => onExplore?.(nucleo.id)}
        className={`mt-3 flex w-full items-center justify-between border-t pt-3 text-left text-[0.65rem] font-semibold uppercase tracking-[0.08em] ${light ? "border-primary/15 text-primary" : "border-primary-foreground/15 text-[color:var(--energy)]"}`}
      >
        Explorar território <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}
