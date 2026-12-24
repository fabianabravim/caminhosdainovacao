import { useId, useState } from "react";
import {
  Beef,
  Carrot,
  ChevronDown,
  Coffee,
  CookingPot,
  ExternalLink,
  Flame,
  MapPin,
  Mountain,
  Sprout,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import {
  FONTE_RADAR_PI,
  INDICACOES_GEOGRAFICAS_ES,
  imagemIndicacaoValida,
  resumoIndicacoesGeograficas,
  SUBTITULO_INDICACOES_GEOGRAFICAS,
  TEXTO_INDICACOES_GEOGRAFICAS,
  TITULO_CARTAO_INDICACOES_GEOGRAFICAS,
  type FonteRadarPI,
  type IconeIndicacaoGeografica,
  type IndicacaoGeografica,
  type TipoIndicacaoGeografica,
} from "./radarPI";


/** Rótulo curto do selo de tipo nos minicartões (só apresentação; o dado continua em radarPI.ts). */
const SELO_TIPO: Record<TipoIndicacaoGeografica, { rotulo: string; variante: "procedencia" | "origem" }> = {
  "Indicação de Procedência": { rotulo: "Procedência", variante: "procedencia" },
  "Denominação de Origem": { rotulo: "Denominação de origem", variante: "origem" },
};

/** Ícone ilustrativo por produto (lucide-react; sem selos, logotipos ou imagens de terceiros). */
export const ICONES_IG: Record<IconeIndicacaoGeografica, LucideIcon> = {
  panela: CookingPot,
  pedra: Mountain,
  planta: Sprout,
  raiz: Carrot,
  carne: Beef,
  cafe: Coffee,
  pimenta: Flame, // lucide-react 0.575 não tem "Pepper"
  grao: Wheat,
};

/** Ordem de exibição: ano de registro e, em empate, nome (depois produto, para nomes repetidos). */
export function ordenarIndicacoesGeograficas(lista: readonly IndicacaoGeografica[]) {
  return [...lista].sort(
    (a, b) =>
      a.ano - b.ano ||
      a.nome.localeCompare(b.nome, "pt-BR") ||
      a.produto.localeCompare(b.produto, "pt-BR"),
  );
}

/** Ícone do produto ou, se houver imagem local válida (com alt e crédito), a imagem. */
function VisualIndicacaoGeografica({ ig }: { ig: IndicacaoGeografica }) {
  if (imagemIndicacaoValida(ig.imagem)) {
    return (
      <span className="home-pi-ig-visual home-pi-ig-visual--imagem">
        <img src={ig.imagem.src} alt={ig.imagem.alt} width={40} height={40} loading="lazy" decoding="async" />
      </span>
    );
  }
  const Icone = ICONES_IG[ig.icone];
  return (
    <span className="home-pi-ig-visual" data-icone-ig={ig.icone}>
      <Icone aria-hidden="true" focusable="false" />
    </span>
  );
}

/** Selo de fonte; link só quando há url. */
function SeloFonteRadarPI({ fonte }: { fonte: FonteRadarPI }) {
  const url = fonte.url?.trim();
  return (
    <p className="home-pi-source">
      Fonte:{" "}
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="home-pi-source-link">
          {fonte.texto}
          <ExternalLink aria-hidden="true" className="ml-1 inline h-3.5 w-3.5 align-[-2px]" />
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
      ) : (
        fonte.texto
      )}
    </p>
  );
}

/** Indicações Geográficas do ES (Radar Tecnológico do INPI, julho/2026), sem interpretação. */
export function IndicacoesGeograficasSection({
  fonte = FONTE_RADAR_PI,
  indicacoes = INDICACOES_GEOGRAFICAS_ES,
}: {
  fonte?: FonteRadarPI;
  /** Para testes; por padrão, a lista de radarPI.ts. */
  indicacoes?: readonly IndicacaoGeografica[];
}) {
  const resumoIGs = resumoIndicacoesGeograficas(indicacoes);
  const igsOrdenadas = ordenarIndicacoesGeograficas(indicacoes);
  // Abaixo de 768px a lista só aparece expandida; a partir de 768px o CSS a mostra sempre e oculta o botão.
  const [expandida, setExpandida] = useState(false);
  const idLista = useId();
  const indicadores = [
    { id: "total", valor: resumoIGs.total, rotulo: "reconhecidas pelo INPI" },
    { id: "procedencia", valor: resumoIGs.procedencia, rotulo: "indicações de procedência" },
    { id: "origem", valor: resumoIGs.origem, rotulo: "denominações de origem" },
  ];

  return (
    <section
      id="indicacoes-geograficas"
      aria-labelledby="home-ig-title"
      className="home-section-space bg-[var(--surface-2)] text-foreground"
    >
      <div className="mx-auto max-w-7xl px-5">
        <h2 id="home-ig-title" className="font-brand-condensed text-5xl font-semibold leading-[0.98] sm:text-6xl">
          Indicações Geográficas do Espírito Santo
        </h2>
        <p className="home-description mt-7 max-w-4xl text-lg leading-relaxed text-muted-foreground">
          {SUBTITULO_INDICACOES_GEOGRAFICAS}
        </p>

        <article className="home-pi-ig" aria-labelledby="home-pi-ig-title">
          <div className="home-pi-ig-corpo">
            <div className="home-pi-ig-intro">
              <div className="home-pi-ig-apresentacao">
                <div className="home-pi-ig-heading">
                  <MapPin aria-hidden="true" />
                  <h3 id="home-pi-ig-title">{TITULO_CARTAO_INDICACOES_GEOGRAFICAS}</h3>
                </div>
                <p className="home-description home-pi-ig-texto">{TEXTO_INDICACOES_GEOGRAFICAS}</p>
              </div>
              <div className="home-pi-ig-numeros">
                <ul className="home-pi-ig-indicadores" aria-label="Resumo das Indicações Geográficas" data-resumo-igs>
                  {indicadores.map((indicador) => (
                    <li key={indicador.id} className="home-pi-ig-indicador" data-indicador-ig={indicador.id}>
                      <span className="home-pi-ig-indicador-valor font-brand-condensed">{indicador.valor}</span>
                      <span className="home-pi-ig-indicador-rotulo">{indicador.rotulo}</span>
                    </li>
                  ))}
                </ul>
                <p className="home-pi-ig-alimentos" data-alimentos-igs>
                  {resumoIGs.alimentos} das {resumoIGs.total} são de alimentos
                </p>
              </div>
            </div>

            <div className="home-pi-ig-colecao">
              <button
                type="button"
                className="home-pi-ig-alternar"
                aria-expanded={expandida}
                aria-controls={idLista}
                onClick={() => setExpandida((atual) => !atual)}
              >
                <ChevronDown aria-hidden="true" className="home-pi-ig-chevron" />
                Ver as {resumoIGs.total} Indicações Geográficas
              </button>
              <ul
                id={idLista}
                className="home-pi-ig-lista"
                data-expandida={expandida ? "true" : "false"}
                aria-label="Indicações Geográficas reconhecidas pelo INPI"
              >
                {igsOrdenadas.map((ig) => {
                  const selo = SELO_TIPO[ig.tipo];
                  const imagem = imagemIndicacaoValida(ig.imagem) ? ig.imagem : null;
                  return (
                    <li
                      key={`${ig.nome}-${ig.produto}`}
                      className="home-pi-ig-item"
                      data-ig={`${ig.nome} — ${ig.produto}`}
                      data-tipo={selo.variante}
                    >
                      <VisualIndicacaoGeografica ig={ig} />
                      <span className="home-pi-ig-info">
                        <span className="home-pi-ig-nome">{ig.nome}</span>
                        <span className="home-pi-ig-produto">{ig.produto}</span>
                        <span className="home-pi-ig-meta">
                          <span className={`home-pi-ig-selo home-pi-ig-selo--${selo.variante}`}>{selo.rotulo}</span>
                        </span>
                        {imagem ? <span className="home-pi-ig-credito">Imagem: {imagem.credito}</span> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <footer className="home-pi-ig-rodape">
            <SeloFonteRadarPI fonte={fonte} />
          </footer>
        </article>
      </div>
    </section>
  );
}
