import type { ReactNode } from "react";
import {
  Building2,
  ChartNoAxesCombined,
  Factory,
  FlaskConical,
  GraduationCap,
  Landmark,
  Lightbulb,
  MapPin,
  Network,
  Rocket,
  Sprout,
  Users,
} from "lucide-react";
import { PublicHeaderAccessButton } from "@/components/PublicHeaderAccessButton";
import { dimensoes } from "./dimensoes";
import { MediaSection } from "./MediaSection";
import comunidade from "@/assets/home-institutional/comunidade.jpg";
import caparao from "@/assets/home-institutional/caparao.jpg";
import rioDoce from "@/assets/home-institutional/rio-doce.jpg";

const conceitos = [
  {
    titulo: "Novas soluções",
    texto: "Ideias que resolvem problemas de novas maneiras.",
    Icon: Lightbulb,
  },
  {
    titulo: "Melhores processos",
    texto: "Novas formas de produzir, organizar e prestar serviços.",
    Icon: Sprout,
  },
  { titulo: "Conexões", texto: "Pessoas e organizações trabalhando juntas.", Icon: Network },
  {
    titulo: "Território",
    texto: "Soluções conectadas às necessidades e oportunidades locais.",
    Icon: Landmark,
  },
  { titulo: "Impacto", texto: "Conhecimento transformado em desenvolvimento.", Icon: Rocket },
] as const;

const atores = [
  { nome: "Universidades", Icon: GraduationCap },
  { nome: "Empresas", Icon: Factory },
  { nome: "Startups", Icon: Rocket },
  { nome: "Governos", Icon: Landmark },
  { nome: "Ensino e pesquisa", Icon: FlaskConical },
  { nome: "Ambientes de inovação", Icon: Building2 },
  { nome: "Empreendedores", Icon: Sprout },
  { nome: "Comunidades", Icon: Users },
] as const;

export function HomeSections({ territorialSection }: { territorialSection: ReactNode }) {
  return (
    <>
      <section
        id="sobre"
        aria-labelledby="home-project-title"
        className="home-section-space relative overflow-hidden bg-[var(--surface)] text-foreground"
      >
        <div className="topo-lines absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--violet-mid)]">
            Caminhos da Inovação
          </p>
          <h2
            id="home-project-title"
            className="mt-5 font-brand-condensed text-5xl font-semibold leading-[0.98] sm:text-6xl"
          >
            O Projeto
          </h2>
          <p className="home-description mt-7 max-w-5xl text-lg leading-relaxed text-muted-foreground">
            O Caminhos da Inovação é uma iniciativa voltada ao fortalecimento do ecossistema de
            inovação e ao desenvolvimento regional sustentável do Espírito Santo. Por meio de 14
            núcleos territoriais, conecta pessoas, identifica potencialidades e transforma
            informações em oportunidades para os municípios capixabas.
          </p>
          <div className="home-project-columns mt-8 grid gap-7 lg:grid-cols-3 lg:gap-8">
            {[
              {
                title: "Conexão Territorial",
                text: "Articula governo, empresas, instituições e comunidades para fortalecer a inovação nos territórios.",
                Icon: Network,
              },
              {
                title: "Inteligência de Dados",
                text: "Transforma informações coletadas em campo em conhecimento para apoiar decisões e investimentos.",
                Icon: ChartNoAxesCombined,
              },
              {
                title: "Impacto Regional",
                text: "Valoriza as vocações locais e contribui para o desenvolvimento social, econômico e territorial.",
                Icon: MapPin,
              },
            ].map(({ title, text, Icon }) => (
              <div key={title} className="min-w-0 border-t border-primary/15 pt-5">
                <Icon className="mb-3 h-6 w-6 text-primary" aria-hidden="true" />
                <h3 className="text-xl font-semibold leading-tight">{title}</h3>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section
        id="inovacao"
        className="relative overflow-hidden bg-[var(--surface)] text-foreground"
      >
        <div className="topo-lines absolute inset-0 opacity-30" />
        <div className="home-section-space relative mx-auto max-w-7xl px-5">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--violet-mid)]">
                Inovação com propósito
              </p>
              <h2 className="mt-5 font-brand-condensed text-5xl font-semibold leading-[0.98] sm:text-6xl">
                O que é inovação?
              </h2>
              <div className="mt-7 max-w-xl space-y-5 text-lg leading-relaxed text-muted-foreground">
                <p className="home-description inovacao-copy">
                  {
                    "Para o Caminhos da Inovação, inovar é a implementação de práticas, soluções, métodos ou processos novos que respondem a desafios reais e geram valor tangível e intangível para o território. Vai além da tecnologia, focando na transformação de ideias em ações de impacto social, econômico e cultural por meio da conexão entre os atores locais."
                  }
                </p>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-lg">
              <img
                src={comunidade}
                alt="Pessoas colaborando em um ambiente de inovação"
                className="aspect-[4/3] h-full w-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,color-mix(in_oklab,var(--brand-dark)_88%,transparent))]" />
              <p className="absolute bottom-5 left-5 max-w-xs text-xl font-semibold leading-tight text-primary-foreground">
                A inovação ganha forma quando pessoas e territórios trabalham juntos.
              </p>
            </div>
          </div>

          <div className="mt-14">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              Desdobramentos do conceito
            </p>
            <div className="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-5">
              {conceitos.map(({ titulo, texto, Icon }) => (
                <div
                  key={titulo}
                  className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 border-t border-border py-4"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">{titulo}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{texto}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      {territorialSection}
      <section
        id="potencialidades"
        aria-labelledby="home-potential-title"
        className="home-section-space bg-[var(--surface-2)] text-foreground"
      >
        <div className="mx-auto max-w-7xl px-5">
          <h2
            id="home-potential-title"
            className="font-brand-condensed text-5xl font-semibold leading-[0.98] sm:text-6xl"
          >
            Potencialidades
          </h2>
          <p className="home-description mt-7 max-w-4xl text-lg leading-relaxed text-muted-foreground">
            {
              "Cada território possui características, saberes e oportunidades que podem impulsionar a inovação. Conheça as potencialidades regionais e as Indicações Geográficas que valorizam a identidade e o desenvolvimento do Espírito Santo."
            }
          </p>
          <div className="home-potential-grid mt-8 grid gap-6 lg:mt-10 lg:grid-cols-2">
            <article className="home-potential-card">
              <div className="home-potential-heading">
                <Sprout aria-hidden="true" />
                <h3 className="text-2xl font-semibold">Potencialidades Regionais</h3>
              </div>
              <p className="home-description mt-5 text-base leading-relaxed text-muted-foreground">
                {
                  "As regiões capixabas possuem vocações, conhecimentos e oportunidades próprias. Conhecer essas potencialidades ajuda a identificar caminhos para fortalecer a inovação e promover o desenvolvimento dos territórios."
                }
              </p>
            </article>
            <article className="home-potential-card">
              <div className="home-potential-heading">
                <MapPin aria-hidden="true" />
                <h3 className="text-2xl font-semibold">Indicações Geográficas Registradas</h3>
              </div>
              <p className="home-description mt-5 text-base leading-relaxed text-muted-foreground">
                {
                  "As Indicações Geográficas valorizam produtos associados à origem e à identidade de um território. Esse reconhecimento contribui para preservar tradições, fortalecer produtores e ampliar oportunidades de desenvolvimento regional."
                }
              </p>
            </article>
          </div>
        </div>
      </section>
      <section id="conectores" className="bg-[var(--paper)] text-[color:var(--paper-foreground)]">
        <div className="home-section-space mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--violet-mid)]">
              Ecossistema capixaba
            </p>
            <h2 className="mt-5 font-brand-condensed text-5xl font-semibold leading-none sm:text-6xl">
              Onde a Inovação Acontece?
            </h2>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-[color:var(--paper-muted)]">
              {
                "A inovação surge quando diferentes atores compartilham conhecimento, identificam oportunidades e constroem soluções juntos."
              }
            </p>
            <div className="mt-8 grid grid-cols-2 gap-x-5 sm:grid-cols-4 lg:grid-cols-2">
              {atores.map(({ nome, Icon }) => (
                <div
                  key={nome}
                  className="grid min-w-0 grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-2 border-t border-primary/15 py-3"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-medium leading-5">{nome}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="home-territory-photos">
            <div className="home-photo-frame">
              <img
                src={caparao}
                alt="Paisagem do território capixaba"
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>
            <div className="home-photo-frame">
              <img
                src={rioDoce}
                alt="Cidade e território no Espírito Santo"
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>
      <section
        id="jornada"
        aria-labelledby="home-rota-title"
        className="relative overflow-hidden bg-[var(--brand-dark)] text-primary-foreground"
      >
        <div className="home-rota-intro relative">
          <div className="home-section-space mx-auto grid max-w-7xl gap-10 px-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--brand-dark)]">
                Caminhos da Inovação
              </p>
              <h2 id="home-rota-title" className="home-rota-brand mt-5">
                <img
                  src="/assets/Logo ROTA da Inovação em Roxo e Dourado.png"
                  alt="ROTA da Inovação"
                  width={1689}
                  height={931}
                  className="home-rota-logo"
                  loading="lazy"
                />
              </h2>
              <p className="mt-5 text-xl font-semibold leading-relaxed text-[color:var(--brand-dark)]">
                {"Reconhecer. Ouvir. Traduzir. Articular."}
              </p>
            </div>
            <div className="home-rota-copy min-w-0">
              <p className="home-description max-w-3xl text-lg leading-relaxed text-[color:var(--brand-dark)]">
                {
                  "Entre na Jornada da Inovação Capixaba e ajude a revelar, fortalecer e transformar o ecossistema de inovação do seu território. O Conector reconhece o território, ouve seus atores, traduz suas percepções em conhecimento para o projeto e articula relações que contribuem para a inovação."
                }
              </p>
              <PublicHeaderAccessButton className="mt-7" />
            </div>
          </div>
        </div>
        <div className="relative">
          <div className="topo-lines absolute inset-0 opacity-40" aria-hidden="true" />
          <div className="home-section-space relative mx-auto max-w-7xl px-5">
            <div className="relative grid gap-7 md:grid-cols-2 xl:grid-cols-4">
              <div className="route-line absolute left-[10%] right-[10%] top-7 hidden h-0.5 xl:block" />
              {dimensoes.map((dimensao, index) => (
                <article
                  key={dimensao.id}
                  className="home-rota-movement relative grid grid-cols-[3.75rem_minmax(0,1fr)] gap-4 xl:block"
                >
                  <span className="home-rota-marker relative z-10 grid h-14 w-14 place-items-center rounded-full border border-primary-foreground/25 bg-[var(--brand-dark)] text-xl text-primary-foreground shadow-xl">
                    {dimensao.icone}
                  </span>
                  <div className="xl:mt-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-foreground/55">
                      0{index + 1}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold uppercase">{dimensao.nome}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-primary-foreground/90">
                      {dimensao.descricao}
                    </p>
                  </div>
                </article>
              ))}
            </div>
            <div className="mt-12">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary-foreground/75">
                Uma jornada coletiva
              </p>
              <PublicHeaderAccessButton className="mt-5" />
            </div>
          </div>
        </div>
      </section>
      <MediaSection />
    </>
  );
}
