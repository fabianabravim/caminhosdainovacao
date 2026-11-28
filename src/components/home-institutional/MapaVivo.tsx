import { contornoES, nucleoMap, nucleos, pontosTerritoriais } from "./nucleos";
import { useEffect, useId, useState } from "react";
import { ES_VIEWBOX, ES_VIEW_HEIGHT } from "./geoES";
import { cn } from "@/lib/utils";
import type { Conexao, Nucleo } from "./types";

interface Props {
  conexoes: Conexao[];
  selecionado?: string | null;
  selecionados?: string[];
  onSelecionar?: (id: string) => void;
  onHover?: (id: string | null) => void;
  destaque?: string;
  className?: string;
  labels?: boolean;
  /** Label layout for the Home hero only; geographic points remain unchanged. */
  heroLabels?: boolean;
  /** Subtle territorial boundaries for the Home hero. */
  divisoesHero?: boolean;
  /** Opt-in interaction and label layout for the Territórios section only. */
  territorios?: boolean;
  interativo?: boolean;
  particulas?: boolean;
  /** Núcleos visíveis (para a sequência do Modo Apresentação). */
  visiveis?: string[];
  /** Conexões visíveis; quando ausente, todas aparecem. */
  conexoesVisiveis?: boolean;
  /**
   * Pontos de luz espalhados pelo território representando atores,
   * iniciativas, conhecimento, oportunidades e inovação. Sem linhas.
   */
  pontosTerritoriais?: boolean;
}

// SVG display positions only. No projection, geographic coordinates or node positions are changed.
const heroLabelLayout: Record<
  string,
  {
    x: number;
    y: number;
    anchor: "start" | "end";
    lines: string[];
    bend?: { x: number; y: number };
  }
> = {
  vitoria: { x: 316, y: 432, anchor: "start", lines: ["Vitória"], bend: { x: 282, y: 430 } },
  "vila-velha": { x: 316, y: 472, anchor: "start", lines: ["Vila Velha"] },
  serra: { x: 316, y: 390, anchor: "start", lines: ["Serra e Fundão"] },
  cariacica: { x: 214, y: 424, anchor: "end", lines: ["Cariacica"] },
  "viana-fundao-guarapari": {
    x: 222,
    y: 504,
    anchor: "end",
    lines: ["Guarapari", "e Viana"],
  },
  "central-serrana": { x: 187, y: 366, anchor: "end", lines: ["Central", "Serrana"] },
  "sudoeste-serrana": { x: 176, y: 450, anchor: "end", lines: ["Sudoeste", "Serrana"] },
  "litoral-sul": { x: 248, y: 567, anchor: "start", lines: ["Litoral Sul"] },
  "centro-sul": { x: 138, y: 596, anchor: "end", lines: ["Centro Sul"] },
  caparao: { x: 18, y: 557, anchor: "start", lines: ["Caparaó"], bend: { x: 8, y: 535 } },
  "rio-doce": { x: 306, y: 266, anchor: "end", lines: ["Rio Doce"] },
  "centro-oeste": { x: 190, y: 292, anchor: "end", lines: ["Centro-Oeste"] },
  nordeste: { x: 382, y: 137, anchor: "end", lines: ["Nordeste"], bend: { x: 390, y: 157 } },
  noroeste: { x: 270, y: 137, anchor: "end", lines: ["Noroeste"], bend: { x: 278, y: 158 } },
};

// Presentation offsets only: the official path, projection and markers stay intact.
const territoryLabelLayout: typeof heroLabelLayout = {
  ...heroLabelLayout,
  cariacica: { x: 150, y: 408, anchor: "end", lines: ["Cariacica"] },
  "central-serrana": { x: 187, y: 346, anchor: "end", lines: ["Central", "Serrana"] },
  "sudoeste-serrana": { x: 176, y: 455, anchor: "end", lines: ["Sudoeste", "Serrana"] },
  "viana-fundao-guarapari": {
    x: 316,
    y: 511,
    anchor: "start",
    lines: ["Guarapari", "e Viana"],
  },
};

/** Visual leaders stop outside the marker and route around nearby metropolitan points. */
function heroLeader(node: Nucleo, label: (typeof heroLabelLayout)[string], radius: number) {
  const end = { x: label.x + (label.anchor === "end" ? 5 : -5), y: label.y - 5 };
  const next = label.bend ?? end;
  const dx = next.x - node.x;
  const dy = next.y - node.y;
  const length = Math.hypot(dx, dy) || 1;
  const x = node.x + (dx / length) * (radius + 3);
  const y = node.y + (dy / length) * (radius + 3);
  return `M${x} ${y} ${label.bend ? `L${label.bend.x} ${label.bend.y}` : ""} L${end.x} ${end.y}`;
}

function curva(de: { x: number; y: number }, para: { x: number; y: number }) {
  const mx = (de.x + para.x) / 2 + (para.y - de.y) * 0.16;
  const my = (de.y + para.y) / 2 - (para.x - de.x) * 0.16;
  return `M${de.x} ${de.y} Q${mx} ${my} ${para.x} ${para.y}`;
}

export function MapaVivo({
  conexoes,
  selecionado,
  selecionados,
  onSelecionar,
  onHover,
  destaque = "serra",
  className,
  labels = true,
  heroLabels = false,
  divisoesHero = false,
  territorios = false,
  interativo = true,
  particulas = false,
  visiveis,
  conexoesVisiveis = true,
  pontosTerritoriais: exibirPontos = false,
}: Props) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const fillId = `mapaFill-${instanceId}`;
  const linkId = `linkGrad-${instanceId}`;
  const glowId = `softGlow-${instanceId}`;
  const clipId = `territorioClip-${instanceId}`;
  const [areasTerritoriais, setAreasTerritoriais] = useState<{ id: string; path: string }[]>([]);
  const [areaEmFoco, setAreaEmFoco] = useState<string | null>(null);
  const estaSelecionado = (id: string) => selecionado === id || !!selecionados?.includes(id);

  useEffect(() => {
    if (!territorios && !divisoesHero) return;
    let ativo = true;
    void import("./nucleos-projetados.json").then(({ default: areas }) => {
      if (ativo) setAreasTerritoriais(areas);
    });
    return () => { ativo = false; };
  }, [territorios, divisoesHero]);

  /**
   * Seleção por proximidade: o clique em qualquer ponto próximo a um núcleo
   * seleciona o núcleo mais próximo. Isso evita que brilhos/halos animados
   * ou a sobreposição de pontos na região metropolitana capturem o clique
   * do núcleo errado.
   */
  const nucleoProximo = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    let melhor: Nucleo | null = null;
    let melhorDist = Infinity;
    for (const n of nucleos) {
      if (visiveis && !visiveis.includes(n.id)) continue;
      const d = Math.hypot(n.x - pt.x, n.y - pt.y);
      if (d < melhorDist) {
        melhorDist = d;
        melhor = n;
      }
    }
    // Só seleciona quando o clique está razoavelmente próximo de um núcleo.
    return melhor && melhorDist <= 26 ? melhor : null;
  };

  const handleMapClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!interativo || !onSelecionar) return;
    const melhor = nucleoProximo(event.currentTarget, event.clientX, event.clientY);
    if (melhor) onSelecionar(melhor.id);
  };

  const atualizarHoverMarcadorHero = (event: React.MouseEvent<SVGGElement>, nucleo: Nucleo) => {
    const target = event.target;
    const rotulo = target instanceof Element && target.closest(".hero-map-label-group");
    const svg = event.currentTarget.ownerSVGElement;
    const id = rotulo || !svg ? nucleo.id : (nucleoProximo(svg, event.clientX, event.clientY)?.id ?? nucleo.id);
    if (areaEmFoco !== id) {
      setAreaEmFoco(id);
      onHover?.(id);
    }
  };

  return (
    <svg
      viewBox={territorios && labels ? `-24 -8 480 ${ES_VIEW_HEIGHT + 16}` : ES_VIEWBOX}
      preserveAspectRatio="xMidYMid meet"
      className={cn("h-full w-full select-none overflow-visible", className)}
      role={territorios ? "group" : "img"}
      aria-label="Mapa vivo da inovação do Espírito Santo com os 14 núcleos regionais"
      onClick={handleMapClick}
    >
      <defs>
        {(territorios || divisoesHero) && <clipPath id={clipId}><path d={contornoES} /></clipPath>}
        <linearGradient id={fillId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--map-fill-start)" stopOpacity="0.96" />
          <stop offset="100%" stopColor="var(--map-fill-end)" stopOpacity="0.96" />
        </linearGradient>
        <linearGradient id={linkId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--brand-primary)" />
          <stop offset="100%" stopColor="var(--brand-secondary)" />
        </linearGradient>
        <filter id={glowId} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* 1. contorno é traçado, 2. preenchimento surge suavemente */}
      <path d={contornoES} fill={`url(#${fillId})`} stroke="none" className="anim-mapa-fill" />
      {(territorios || divisoesHero) && (
        <g clipPath={`url(#${clipId})`} aria-hidden="true" className={divisoesHero ? "anim-mapa-fill" : undefined}>
          {areasTerritoriais.map((area) => (
            <path
              key={area.id}
              data-area-nucleo={area.id}
              d={area.path}
              fill={estaSelecionado(area.id) ? "#7F6AAF" : areaEmFoco === area.id ? "#C5B7DF" : territorios ? "#EDE8F5" : "transparent"}
              fillRule="evenodd"
              stroke={territorios ? "#9D8BBD" : "#C9BFDC"}
              strokeWidth={territorios ? "1" : "0.7"}
              strokeOpacity={territorios ? 1 : 0.7}
              strokeLinejoin="round"
              className={cn(interativo && "cursor-pointer", divisoesHero && "hero-territory-area")}
              onMouseEnter={interativo ? () => { setAreaEmFoco(area.id); if (divisoesHero) onHover?.(area.id); } : undefined}
              onMouseLeave={interativo ? () => { setAreaEmFoco(null); if (divisoesHero) onHover?.(null); } : undefined}
              onClick={interativo && onSelecionar ? (event) => { event.stopPropagation(); onSelecionar(area.id); } : undefined}
            />
          ))}
        </g>
      )}
      <path
        d={contornoES}
        fill="none"
        stroke="var(--brand-primary)"
        strokeOpacity="0.12"
        strokeWidth="5"
        filter={`url(#${glowId})`}
        className="anim-mapa-fill"
      />
      <path
        d={contornoES}
        fill="none"
        stroke="var(--brand-primary)"
        strokeOpacity="0.7"
        strokeWidth="1.4"
        className="anim-mapa-traco"
      />

      {exibirPontos && (
        <g aria-hidden="true" className="anim-mapa-pontos">
          {pontosTerritoriais.map((p, i) => (
            <g key={`pt-${i}`}>
              <circle
                cx={p.x}
                cy={p.y}
                r={p.r + 2.4}
                fill="var(--brand-primary)"
                fillOpacity="0.1"
                className="anim-spark"
                style={{ animationDelay: p.delay, transformOrigin: `${p.x}px ${p.y}px` }}
              />
              <circle
                cx={p.x}
                cy={p.y}
                r={p.r}
                fill="var(--brand-primary)"
                fillOpacity="0.7"
                className="anim-spark"
                style={{ animationDelay: p.delay, transformOrigin: `${p.x}px ${p.y}px` }}
              />
            </g>
          ))}
        </g>
      )}

      {conexoesVisiveis && (
        <g className="anim-mapa-conexoes">
          {conexoes.map((c) => {
            const de = nucleoMap[c.de];
            const para = nucleoMap[c.para];
            if (!de || !para) return null;
            if (visiveis && (!visiveis.includes(c.de) || !visiveis.includes(c.para))) return null;
            return (
              <path
                key={`${c.de}-${c.para}`}
                d={curva(de, para)}
                fill="none"
                stroke={c.colaborativa ? `url(#${linkId})` : "var(--brand-primary)"}
                strokeWidth={c.colaborativa ? 2.4 : 1.1}
                strokeLinecap="round"
                className={c.colaborativa ? "anim-flow" : undefined}
                filter={c.colaborativa ? `url(#${glowId})` : undefined}
                opacity={c.colaborativa ? 0.95 : 0.5 + c.intensidade * 0.3}
              />
            );
          })}
        </g>
      )}

      {particulas && conexoesVisiveis && (
        <g>
          {conexoes.slice(0, 12).map((c, i) => {
            const de = nucleoMap[c.de];
            const para = nucleoMap[c.para];
            if (!de || !para) return null;
            if (visiveis && (!visiveis.includes(c.de) || !visiveis.includes(c.para))) return null;
            return (
              <circle
                key={`p-${c.de}-${c.para}`}
                r="1.9"
                fill="var(--brand-primary)"
                fillOpacity="0.9"
              >
                <animateMotion
                  dur={`${9 + (i % 5) * 1.6}s`}
                  begin={`${(i % 6) * 1.2}s`}
                  repeatCount="indefinite"
                  path={curva(de, para)}
                  keyPoints="0;1"
                  keyTimes="0;1"
                  calcMode="linear"
                />
              </circle>
            );
          })}
        </g>
      )}

      <g className="anim-mapa-pontos">
        {nucleos.map((n) => {
          if (visiveis && !visiveis.includes(n.id)) return null;
          const ativo = estaSelecionado(n.id);
          const meu = n.id === destaque;
          const r = meu ? 8 : 5.5;
          const label = territorios
            ? territoryLabelLayout[n.id]
            : heroLabels
              ? heroLabelLayout[n.id]
              : undefined;
          return (
            <g
              key={n.id}
              onMouseEnter={interativo ? (event) => { if (divisoesHero) atualizarHoverMarcadorHero(event, n); else onHover?.(n.id); } : undefined}
              onMouseMove={interativo && divisoesHero ? (event) => atualizarHoverMarcadorHero(event, n) : undefined}
              onMouseLeave={interativo ? () => { if (divisoesHero) setAreaEmFoco(null); onHover?.(null); } : undefined}
              onFocus={interativo ? () => { if (divisoesHero) setAreaEmFoco(n.id); onHover?.(n.id); } : undefined}
              onBlur={interativo ? () => { if (divisoesHero) setAreaEmFoco(null); onHover?.(null); } : undefined}
              onKeyDown={
                interativo
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelecionar?.(n.id);
                      }
                    }
                  : undefined
              }
              tabIndex={interativo ? 0 : undefined}
              role={interativo ? "button" : undefined}
              aria-label={interativo ? `Explorar núcleo ${n.nome}` : undefined}
              aria-pressed={territorios && interativo ? ativo : undefined}
              aria-controls={territorios ? "home-territory-selection" : undefined}
              data-nucleo={territorios ? n.id : undefined}
              className={cn(interativo && "cursor-pointer", territorios && "home-territory-node")}
            >
              {interativo && <circle cx={n.x} cy={n.y} r={16} fill="transparent" />}
              <circle
                cx={n.x}
                cy={n.y}
                r={r + 8}
                fill="var(--brand-primary)"
                fillOpacity={meu ? 0.28 : 0.18}
                className="anim-node pointer-events-none"
                style={{
                  animationDelay: `${((n.x + n.y) % 30) / 10}s`,
                  transformOrigin: `${n.x}px ${n.y}px`,
                }}
              />
              {(ativo || meu) && (
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={r + 6}
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeOpacity="0.8"
                  strokeWidth="1.2"
                  className="anim-halo pointer-events-none"
                  style={{ transformOrigin: `${n.x}px ${n.y}px` }}
                />
              )}
              <circle
                cx={n.x}
                cy={n.y}
                r={ativo ? r + 2 : r}
                fill={
                  meu
                    ? "var(--brand-primary)"
                    : ativo
                      ? "var(--brand-secondary)"
                      : "var(--brand-primary)"
                }
                stroke="var(--surface)"
                strokeWidth="1.4"
                className="pointer-events-none transition-all duration-200"
              />
              {territorios && (
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={r + 7}
                  className="home-territory-focus-ring pointer-events-none"
                  fill="none"
                  stroke="var(--brand-dark)"
                  strokeWidth="2"
                  strokeDasharray={ativo ? undefined : "3 3"}
                  aria-hidden="true"
                />
              )}
              {labels && label ? (
                <g
                  className={territorios ? "home-territory-label-group" : "hero-map-label-group"}
                  aria-hidden="true"
                  onClick={
                    (territorios || divisoesHero) && interativo
                      ? (event) => {
                          event.stopPropagation();
                          onSelecionar?.(n.id);
                        }
                      : undefined
                  }
                >
                  {territorios && (
                    <rect
                      x={
                        label.anchor === "end"
                          ? label.x - Math.max(...label.lines.map((line) => line.length)) * 8.5 - 8
                          : label.x - 8
                      }
                      y={label.y - 18}
                      width={Math.max(...label.lines.map((line) => line.length)) * 8.5 + 16}
                      height={label.lines.length * 22 + 4}
                      rx="5"
                      className="home-territory-label-target"
                    />
                  )}
                  <path
                    d={heroLeader(n, label, ativo ? r + 2 : r)}
                    className={territorios ? "home-territory-leader" : "hero-map-leader"}
                    fill="none"
                  />
                  <text
                    x={label.x}
                    y={label.y}
                    textAnchor={label.anchor}
                    className={territorios ? "home-territory-label" : "hero-map-label"}
                  >
                    {label.lines.map((line, i) => (
                      <tspan key={line} x={label.x} dy={i ? (territorios ? 22 : 20) : 0}>
                        {line}
                      </tspan>
                    ))}
                  </text>
                </g>
              ) : (
                labels && (
                  <text
                    x={n.x + (n.labelAnchor === "end" ? -(r + 6) : r + 6) + (n.labelDx ?? 0)}
                    y={n.y + 3.5 + (n.labelDy ?? 0)}
                    textAnchor={n.labelAnchor ?? "start"}
                    fontSize="10.5"
                    fontWeight={meu || ativo ? 700 : 500}
                    fill={meu || ativo ? "var(--foreground)" : "var(--muted-foreground)"}
                    className="pointer-events-none"
                  >
                    {n.nome.length > 16 ? `${n.nome.slice(0, 15)}…` : n.nome}
                  </text>
                )
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
