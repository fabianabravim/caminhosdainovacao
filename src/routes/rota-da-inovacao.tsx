import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import {
  ArrowDown,
  BookOpen,
  BookText,
  Compass,
  MoveRight,
  Infinity as InfinityIcon,
  Sparkles,
  NotebookText,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  MapPin,
} from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { PublicHeaderAccessButton } from "@/components/PublicHeaderAccessButton";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { registrosRota, type RegistroRota } from "@/components/rota-registros";
import "@/styles/rota-typography.css";

export const Route = createFileRoute("/rota-da-inovacao")({
  head: () => ({
    meta: [
      { title: "ROTA da Inovação — Os quatro movimentos do Conector" },
      {
        name: "description",
        content:
          "Reconhecer, Ouvir, Traduzir e Articular: quatro movimentos complementares para conectar pessoas, iniciativas e oportunidades nos territórios capixabas.",
      },
      { property: "og:title", content: "ROTA da Inovação — Caminhos da Inovação" },
      {
        property: "og:description",
        content:
          "Conheça os quatro movimentos do Conector e fortaleça a inovação nos territórios capixabas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "/rota-da-inovacao" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..700&family=Public+Sans:wght@400;500;600;700&display=swap",
      },
      { rel: "canonical", href: "/rota-da-inovacao" },
    ],
  }),
  component: RotaPage,
});

type Movement = {
  letter: string;
  title: string;
  text: string;
  image?: { src: string; alt: string; position?: string };
};

const movements: Movement[] = [
  {
    letter: "R",
    title: "Reconhecer",
    text: "Explorar o território, identificar os atores e conhecer suas iniciativas.",
    image: {
      src: "/assets/reconhecer.png",
      alt: "Três pessoas observam o território durante uma visita de campo, com uma prancheta para registrar informações.",
      position: "center 20%",
    },
  },
  {
    letter: "O",
    title: "Ouvir",
    text: "Conhecer as percepções, experiências, necessidades e perspectivas dos atores.",
    image: {
      src: "/assets/ouvir.jpg",
      alt: "Participantes sentados em uma ampla roda de conversa em um espaço comunitário.",
      position: "center 60%",
    },
  },
  {
    letter: "T",
    title: "Traduzir",
    text: "Levar ao projeto as percepções e os conhecimentos do território, organizando e registrando as informações de forma clara e fiel.",
    image: {
      src: "/assets/traduzir.webp",
      alt: "Três pessoas consultam um mapa sobre uma mesa, com anotações e um notebook ao lado.",
      position: "center 35%",
    },
  },
  {
    letter: "A",
    title: "Articular",
    text: "Aproximar o projeto dos atores do território e contribuir para sua mobilização, conforme as orientações da equipe responsável.",
    image: {
      src: "/assets/articular.jpg",
      alt: "Pessoas reunidas ao redor de uma mesa discutem propostas registradas em uma folha de papel.",
      position: "center 25%",
    },
  },
];

function RotaRegistro({ registro }: { registro: RegistroRota }) {
  const rotaPhotos = registro.fotografias;
  const [viewportRef, api] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps" });
  const [snaps, setSnaps] = useState<number[]>([]);
  const [selected, setSelected] = useState(0);
  const [photo, setPhoto] = useState<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const update = useCallback(() => {
    if (!api) return;
    setSnaps(api.scrollSnapList());
    setSelected(api.selectedScrollSnap());
  }, [api]);
  useEffect(() => {
    if (!api) return;
    update();
    api.on("select", update).on("reInit", update);
    return () => { api.off("select", update).off("reInit", update); };
  }, [api, update]);
  const changePhoto = (direction: number) => setPhoto((current) => current === null ? null : (current + direction + rotaPhotos.length) % rotaPhotos.length);
  return (
    <article className="rota-registro" aria-labelledby={`registro-${registro.id}`}>
        <h3 id={`registro-${registro.id}`} className="rota-registro-category">{registro.categoria}</h3>
        <p className="rota-registro-subtitle">{registro.titulo}</p>
        {(registro.data || registro.local) && <div className="rota-registro-meta">
          {registro.data && <span><CalendarDays aria-hidden size={16} />{registro.data}</span>}
          {registro.local && <span><MapPin aria-hidden size={16} />{registro.local}</span>}
        </div>}
        <p className="rota-registro-description">{registro.descricao}</p>
        <div className="rota-gallery-viewport" ref={viewportRef} role="region" aria-label="Fotografias da ROTA em ação" aria-roledescription="carrossel" tabIndex={0} onKeyDown={(event) => { if (event.key === "ArrowRight") { event.preventDefault(); api?.scrollNext(); } else if (event.key === "ArrowLeft") { event.preventDefault(); api?.scrollPrev(); } }}>
          <div className="rota-gallery-track">
            {rotaPhotos.map((item, index) => <div className="rota-gallery-slide" key={item.src} role="group" aria-roledescription="fotografia" aria-label={`${index + 1} de ${rotaPhotos.length}`}>
              <button type="button" className="rota-gallery-item" aria-label={`Ampliar fotografia: ${item.alt}`} onClick={(event) => { triggerRef.current = event.currentTarget; setPhoto(index); }}>
                <img src={item.src} alt={item.alt} width={1920} height={1280} loading="lazy" decoding="async" />
              </button>
            </div>)}
          </div>
        </div>
        {snaps.length > 1 && <div className="rota-gallery-controls">
          <button type="button" aria-label="Fotografias anteriores" onClick={() => api?.scrollPrev()} disabled={selected === 0}><ChevronLeft aria-hidden /></button>
          <div className="rota-gallery-dots">{snaps.map((_, index) => <button type="button" key={index} aria-label={`Ir para posição ${index + 1}`} aria-current={selected === index ? "true" : undefined} onClick={() => api?.scrollTo(index)} />)}</div>
          <button type="button" aria-label="Próximas fotografias" onClick={() => api?.scrollNext()} disabled={selected === snaps.length - 1}><ChevronRight aria-hidden /></button>
        </div>}
        <Dialog open={photo !== null} onOpenChange={(open) => { if (!open) setPhoto(null); }}>
          <DialogContent className="rota-lightbox max-w-5xl border-0 bg-neutral-950 p-5 text-white sm:p-8" onCloseAutoFocus={(event) => { event.preventDefault(); triggerRef.current?.focus(); }} onKeyDown={(event) => { if (event.key === "ArrowLeft") { event.preventDefault(); changePhoto(-1); } else if (event.key === "ArrowRight") { event.preventDefault(); changePhoto(1); } }}>
            <DialogTitle className="sr-only">Fotografia ampliada</DialogTitle>
            <DialogDescription className="sr-only">{photo !== null ? rotaPhotos[photo]?.alt : ""}</DialogDescription>
            {photo !== null && rotaPhotos[photo] && <img src={rotaPhotos[photo].src} alt={rotaPhotos[photo].alt} width={1920} height={1280} className="rota-lightbox-image" />}
            {photo !== null && rotaPhotos[photo]?.credito && <p className="rota-lightbox-credit">{rotaPhotos[photo]?.credito}</p>}
            <div className="rota-lightbox-controls"><button type="button" onClick={() => changePhoto(-1)} aria-label="Fotografia anterior"><ChevronLeft aria-hidden /></button><button type="button" onClick={() => changePhoto(1)} aria-label="Próxima fotografia"><ChevronRight aria-hidden /></button></div>
          </DialogContent>
        </Dialog>
    </article>
  );
}

function RotaGallery() {
  return <section className="rota-content-section rota-gallery" aria-labelledby="rota-gallery-heading">
    <div>
      <h2 id="rota-gallery-heading">A ROTA em ação</h2>
      <p className="rota-gallery-intro">Conheça os momentos de aprendizado, colaboração e construção coletiva que fortalecem os caminhos da inovação no Espírito Santo.</p>
      {registrosRota.map((registro) => <RotaRegistro key={registro.id} registro={registro} />)}
    </div>
  </section>;
}

function RotaPage() {
  return (
    <div className="rota-shell">
      <SiteLayout headerVariant="rota">
        <div className="rota-page">
          <section className="rota-hero">
            <div className="rota-hero-inner">
              <div className="rota-hero-text">
              <div className="rota-hero-brand">
                <p className="rota-eyebrow">Jornada da Inovação Capixaba</p>
                <h1 className="rota-brand-title">
                  <img
                    src="/assets/Logo ROTA da Inovação em Roxo e Dourado.png"
                    alt="ROTA da Inovação"
                    width={1774}
                    height={887}
                    className="rota-brand-logo"
                  />
                </h1>
              </div>
              <div className="rota-hero-copy">
                <h2>Os quatro movimentos do Conector</h2>
                <p className="rota-intro">
                  Uma orientação prática para atuar nos territórios capixabas, conectando pessoas,
                  iniciativas e oportunidades para fortalecer a inovação.
                </p>
                <Button asChild size="lg" className="public-header-access rota-primary-button">
                  <a href="#movimentos">
                    Conheça a ROTA
                    <ArrowDown aria-hidden />
                  </a>
                </Button>
              </div>
              </div>
              <div className="rota-hero-photo">
                <img src="/images/rota/conectores/img_4275.webp" alt="Participantes reunidas em torno de uma mesa, conversando e consultando documentos." width={1920} height={1280} fetchPriority="high" decoding="async" />
              </div>
            </div>
          </section>

          <section className="rota-content-section rota-connectors" aria-labelledby="rota-connectors-heading">
            <div className="rota-connectors-layout">
              <div className="rota-connectors-copy">
                <h2 id="rota-connectors-heading">Pessoas que conectam territórios e transformam realidades.</h2>
                <p>Os Conectores são protagonistas da ROTA da Inovação. Por meio da escuta, da colaboração e do reconhecimento das potencialidades locais, contribuem para aproximar pessoas, instituições e iniciativas, fortalecendo o ecossistema de inovação capixaba.</p>
              </div>
              <img src="/images/rota/conectores/img_4278.webp" alt="Três participantes analisam documentos durante uma atividade em grupo." width={1920} height={1280} loading="lazy" decoding="async" />
            </div>
          </section>

          <section id="movimentos" className="rota-movements rota-content-section scroll-mt-28">
            <div className="mx-auto max-w-7xl">
              <div>
                <p className="text-xs uppercase tracking-widest text-rota-secondary">
                  A atuação no território
                </p>
                <h2 className="mt-3 text-3xl font-semibold sm:text-4xl" style={{ hyphens: "none", textWrap: "balance" }}>
                  Da escuta à transformação: a inovação na prática.
                </h2>
                <p className="mt-4 text-rota-secondary">Quatro movimentos. Muitas conexões.</p>
              </div>
              <div className="rota-card-path">
                <div className="rota-cards">
                  {movements.map(({ letter, title, text, image }) => (
                    <article key={letter} className="rota-movement">
                      <div className="rota-movement-media">
                        {image ? (
                          <img
                            src={image.src}
                            alt={image.alt}
                            width={1600}
                            height={900}
                            loading="lazy"
                            decoding="async"
                            style={{ objectPosition: image.position ?? "center" }}
                          />
                        ) : (
                          <span
                            className="rota-image-placeholder"
                            aria-label={`Imagem de ${title} em breve`}
                          >
                            Imagem em breve
                          </span>
                        )}
                      </div>
                      <div className="rota-editorial-copy">
                        <div className="rota-movement-heading">
                          <span className="rota-letter" aria-hidden="true">
                            {letter}
                          </span>
                          <h3>{title}</h3>
                        </div>
                        <p className="rota-methodology">{text}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <RotaGallery />

          <section className="rota-content-section rota-wiki-section" aria-labelledby="rota-wiki-heading">
            <div className="rota-wiki-panel">
              <div className="rota-wiki-layout">
                <div className="rota-wiki-copy">
                  <div className="rota-wiki-head">
                    <div className="rota-wiki-icon" aria-hidden="true">
                      <BookOpen className="size-6" strokeWidth={1.8} />
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-rota-secondary">
                        Em breve
                      </p>
                      <h2 id="rota-wiki-heading" className="mt-3 text-3xl font-semibold sm:text-4xl">
                        Wiki da Inovação
                      </h2>
                    </div>
                  </div>

                  <p className="mt-5 text-xl font-medium text-rota-dark sm:text-2xl">
                    Um espaço para aprender, compartilhar e conectar conhecimentos.
                  </p>

                  <p className="mt-5 max-w-2xl text-base leading-8 text-rota-dark/80">
                    A Wiki da Inovação será um ambiente colaborativo de conhecimento, reunindo
                    conceitos, metodologias, materiais de referência e conteúdos relacionados à
                    inovação nos territórios capixabas.
                  </p>

                  <p className="mt-4 max-w-2xl text-base leading-8 text-rota-dark/80">
                    Um espaço para apoiar os Conectores e ampliar o acesso ao conhecimento produzido ao
                    longo da jornada.
                  </p>

                  <div className="rota-wiki-status" aria-live="polite">
                    <span className="rota-wiki-status-label">Disponibilidade</span>
                    <span className="rota-wiki-status-badge">Em breve</span>
                  </div>
                </div>

                <aside className="rota-wiki-aside" aria-label="Conteúdos previstos na Wiki da Inovação">
                  <h3>O que você encontrará na Wiki?</h3>
                  <ul className="rota-wiki-list">
                    <li>
                      <span className="rota-wiki-item-icon" aria-hidden="true">
                        <Sparkles className="size-4" strokeWidth={2} />
                      </span>
                      <span>Conceitos de inovação</span>
                    </li>
                    <li>
                      <span className="rota-wiki-item-icon" aria-hidden="true">
                        <Compass className="size-4" strokeWidth={2} />
                      </span>
                      <span>Metodologia ROTA</span>
                    </li>
                    <li>
                      <span className="rota-wiki-item-icon" aria-hidden="true">
                        <BookText className="size-4" strokeWidth={2} />
                      </span>
                      <span>Materiais de referência</span>
                    </li>
                    <li>
                      <span className="rota-wiki-item-icon" aria-hidden="true">
                        <NotebookText className="size-4" strokeWidth={2} />
                      </span>
                      <span>Conhecimento colaborativo</span>
                    </li>
                  </ul>
                </aside>
              </div>
            </div>
          </section>

          <section
            className="rota-content-section rota-territory-journey"
            aria-labelledby="rota-territory-heading"
          >
            <div>
              <div className="rota-territory-intro">
                <h2 id="rota-territory-heading">Uma jornada conectada ao território</h2>
                <p>
                  A ROTA aproxima pessoas, iniciativas e conhecimentos para fortalecer o ecossistema
                  de inovação capixaba.
                </p>
              </div>
              <dl className="rota-territory-highlights">
                <div>
                  <dt>Núcleos regionais</dt>
                  <dd className="rota-territory-number">14</dd>
                </div>
                <div>
                  <dt>Movimentos da ROTA</dt>
                  <dd className="rota-territory-number">4</dd>
                </div>
                <div>
                  <dt>Pessoas, iniciativas e territórios</dt>
                  <dd className="rota-territory-network">Uma rede de conexões</dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="rota-content-section rota-continuity bg-rota-dark text-rota-cream">
            <div className="rota-continuity-inner">
              <div className="rota-continuity-label">
                <InfinityIcon className="size-12 text-rota-gold" strokeWidth={1} aria-hidden />
                <p className="text-xs uppercase tracking-widest text-rota-gold">
                  Uma rota em movimento
                </p>
              </div>
              <div>
                <p className="font-display text-2xl leading-relaxed sm:text-3xl">
                  O Conector reconhece o território, ouve seus atores, traduz suas percepções em
                  conhecimento para o projeto e articula relações que contribuem para a inovação.
                </p>
                <p className="mt-6 max-w-2xl text-base leading-7 text-rota-cream/75">
                  Os movimentos se complementam e se renovam continuamente, sem uma sequência
                  obrigatoriamente linear.
                </p>
              </div>
            </div>
          </section>

          <section className="rota-content-section rota-final">
            <div className="rota-final-inner">
              <div className="rota-final-copy">
                <p className="mb-4 flex items-center gap-2 text-rota-secondary">
                  <MoveRight size={24} aria-hidden />
                  <span className="text-xs uppercase tracking-widest">
                    Sua conexão com o território
                  </span>
                </p>
                <h2 className="text-3xl font-semibold sm:text-4xl">
                  Pronto para percorrer sua ROTA?
                </h2>
                <p className="mt-4 text-base leading-7 text-rota-dark/80">
                  Acesse o ambiente dos Conectores e acompanhe suas atividades no território.
                </p>
              </div>
              <PublicHeaderAccessButton />
            </div>
          </section>
        </div>
      </SiteLayout>
    </div>
  );
}
