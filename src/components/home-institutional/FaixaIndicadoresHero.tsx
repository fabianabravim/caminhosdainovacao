import { INDICADORES_HERO, type IndicadorHero } from "./indicadoresHero";

/** Faixa de indicadores do herói da home (mesma marcação e classes de antes). */
export function FaixaIndicadoresHero({ indicadores = INDICADORES_HERO }: { indicadores?: readonly IndicadorHero[] }) {
  return (
    <div className="home-hero-stats relative border-y border-primary-foreground/15 bg-[var(--brand-dark)]/80 backdrop-blur-xl">
      <div className="home-hero-stats-grid mx-auto grid max-w-7xl grid-cols-2 px-5 sm:grid-cols-4">
        {indicadores.map((indicador) => (
          <Stat key={indicador.id} id={indicador.id} valor={String(indicador.valor)} label={indicador.rotulo} />
        ))}
      </div>
    </div>
  );
}

function Stat({ id, valor, label }: { id: string; valor: string; label: string }) {
  return (
    <div
      className="border-primary-foreground/15 px-4 py-5 odd:border-r sm:border-r sm:last:border-r-0"
      data-indicador-hero={id}
    >
      <strong className="font-brand-condensed text-3xl font-semibold text-primary-foreground">
        {valor}
      </strong>{" "}
      <span className="mt-1 block text-[0.6rem] font-semibold uppercase leading-relaxed tracking-[0.12em] text-primary-foreground/65">
        {label}
      </span>
    </div>
  );
}
