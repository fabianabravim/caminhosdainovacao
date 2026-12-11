import { useEffect, useId, useState } from "react";
import { contornoES, nucleoMap } from "./nucleos";
import { ES_VIEWBOX, ES_VIEW_HEIGHT, projetar } from "./geoES";
import { cn } from "@/lib/utils";
import type { Conexao } from "./types";

interface Props {
  conexoes: Conexao[];
  selecionado?: string | null;
  selecionados?: string[];
  onSelecionar?: (id: string) => void;
  onHover?: (id: string | null) => void;
  onHoverArea?: (area: { id: string; clientX: number; clientY: number } | null) => void;
  destaque?: string;
  className?: string;
  labels?: boolean;
  heroLabels?: boolean;
  divisoesHero?: boolean;
  territorios?: boolean;
  interativo?: boolean;
  visiveis?: string[];
  conexoesVisiveis?: boolean;
}

const tonsTerritoriais = [22, 46, 32, 54, 26, 40, 20, 48, 34, 52, 24, 42, 30, 50];
const curva = (de: { x: number; y: number }, para: { x: number; y: number }) => {
  const mx = (de.x + para.x) / 2 + (para.y - de.y) * 0.16;
  const my = (de.y + para.y) / 2 - (para.x - de.x) * 0.16;
  return `M${de.x} ${de.y} Q${mx} ${my} ${para.x} ${para.y}`;
};

export function MapaVivo({
  conexoes, selecionado, selecionados, onSelecionar, onHover, onHoverArea,
  className, labels = true, heroLabels: _heroLabels, destaque: _destaque,
  divisoesHero = false, territorios = false, interativo = true,
  visiveis, conexoesVisiveis = true,
}: Props) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [areas, setAreas] = useState<{ id: string; path: string }[]>([]);
  const [limites, setLimites] = useState<{ codigo: string; path: string }[]>([]);
  const [emFoco, setEmFoco] = useState<string | null>(null);
  const selecionadoId = (nucleoId: string) => selecionado === nucleoId || !!selecionados?.includes(nucleoId);

  useEffect(() => {
    if (!territorios && !divisoesHero) return;
    let ativo = true;
    void import("./nucleos-projetados.json").then(({ default: data }) => { if (ativo) setAreas(data); });
    if (territorios) void import("@/lib/municipiosES").then(({ caminhosMunicipais }) => {
      if (ativo) setLimites(caminhosMunicipais(projetar));
    });
    return () => { ativo = false; };
  }, [territorios, divisoesHero]);

  const focoArea = (nucleoId: string, clientX: number, clientY: number) => {
    setEmFoco(nucleoId);
    onHoverArea?.({ id: nucleoId, clientX, clientY });
    if (divisoesHero) onHover?.(nucleoId);
  };
  const limparFoco = () => { setEmFoco(null); onHoverArea?.(null); if (divisoesHero) onHover?.(null); };

  return (
    <svg
      viewBox={territorios && labels ? `-24 -8 480 ${ES_VIEW_HEIGHT + 16}` : ES_VIEWBOX}
      preserveAspectRatio="xMidYMid meet"
      className={cn("h-full w-full select-none overflow-visible", className)}
      role={territorios || divisoesHero ? "group" : "img"}
      aria-label="Mapa dos 14 Núcleos Territoriais do Espírito Santo"
    >
      <defs>
        <clipPath id={`territorio-${id}`}><path d={contornoES} /></clipPath>
        <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--map-fill-start)" stopOpacity=".96" />
          <stop offset="100%" stopColor="var(--map-fill-end)" stopOpacity=".96" />
        </linearGradient>
        <linearGradient id={`link-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--brand-primary)" /><stop offset="100%" stopColor="var(--brand-secondary)" />
        </linearGradient>
      </defs>
      <path d={contornoES} fill={`url(#fill-${id})`} className="anim-mapa-fill" />
      {(territorios || divisoesHero) && (
        <g clipPath={`url(#territorio-${id})`}>
          {areas.map((area, index) => {
            const nome = nucleoMap[area.id]?.nome ?? area.id;
            const ativo = selecionadoId(area.id);
            return <path
              key={area.id} data-area-nucleo={area.id} d={area.path}
              fill={territorios ? (ativo ? "var(--brand-dark)" : emFoco === area.id ? "var(--brand-secondary)" : `color-mix(in srgb, var(--brand-secondary) ${tonsTerritoriais[index % 14]}%, var(--paper))`) : (ativo ? "#7F6AAF" : emFoco === area.id ? "#C5B7DF" : "transparent")}
              fillRule="evenodd" stroke={ativo || emFoco === area.id ? "#463868" : territorios ? "#9D8BBD" : "#C9BFDC"}
              strokeWidth={ativo || emFoco === area.id ? 2.2 : territorios ? 1 : .7} strokeOpacity={territorios ? 1 : .8}
              strokeLinejoin="round" vectorEffect="non-scaling-stroke"
              role={interativo ? "button" : undefined} tabIndex={interativo ? 0 : undefined}
              aria-label={`Núcleo ${nome}`} aria-pressed={interativo ? ativo : undefined}
              data-nucleo={area.id} className={cn(interativo && "cursor-pointer", "focus-visible:outline-none")}
              onPointerEnter={interativo ? (event) => focoArea(area.id, event.clientX, event.clientY) : undefined}
              onPointerMove={interativo ? (event) => onHoverArea?.({ id: area.id, clientX: event.clientX, clientY: event.clientY }) : undefined}
              onPointerLeave={interativo ? limparFoco : undefined}
              onFocus={interativo ? (event) => { const r = event.currentTarget.getBoundingClientRect(); focoArea(area.id, r.left + r.width / 2, r.top + r.height / 2); } : undefined}
              onBlur={interativo ? limparFoco : undefined}
              onKeyDown={interativo && onSelecionar ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelecionar(area.id); } } : undefined}
              onClick={interativo && onSelecionar ? (event) => { event.stopPropagation(); onSelecionar(area.id); } : undefined}
            />;
          })}
          {territorios && <g data-limites-municipais pointerEvents="none" fill="none" stroke="var(--brand-dark)" strokeOpacity=".28">
            {limites.map(({ codigo, path }) => <path key={codigo} d={path} strokeWidth=".55" vectorEffect="non-scaling-stroke" />)}
          </g>}
        </g>
      )}
      <path d={contornoES} fill="none" stroke="var(--brand-primary)" strokeOpacity=".7" strokeWidth="1.4" className="anim-mapa-traco" pointerEvents={territorios ? "none" : undefined} />
      {conexoesVisiveis && <g className="anim-mapa-conexoes">{conexoes.map((c) => {
        const de = nucleoMap[c.de]; const para = nucleoMap[c.para];
        if (!de || !para || (visiveis && (!visiveis.includes(c.de) || !visiveis.includes(c.para)))) return null;
        return <path key={`${c.de}-${c.para}`} d={curva(de, para)} fill="none" stroke={c.colaborativa ? `url(#link-${id})` : "var(--brand-primary)"} strokeWidth={c.colaborativa ? 2.4 : 1.1} strokeLinecap="round" className={c.colaborativa ? "anim-flow" : undefined} opacity={c.colaborativa ? .95 : .5 + c.intensidade * .3} />;
      })}</g>}
    </svg>
  );
}
