import { dimensoes, progressoDimensoes } from "@/data/dimensoes";
import { Progresso } from "@/components/ui/Progresso";

export function DimensoesGrid() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {dimensoes.map((d) => (
        <div key={d.id} className="panel tap rounded-2xl p-3.5">
          <div className="flex items-center gap-2">
            <span className="text-base">{d.icone}</span>
            <span className="font-display text-sm font-semibold" style={{ color: d.colorVar }}>
              {d.nome}
            </span>
            <span className="ml-auto text-xs font-semibold text-muted-foreground">
              {progressoDimensoes[d.id]}%
            </span>
          </div>
          <Progresso valor={progressoDimensoes[d.id]} cor={d.colorVar} className="mt-2.5" />
          <p className="mt-2 text-[0.72rem] leading-relaxed text-muted-foreground">{d.descricao}</p>
        </div>
      ))}
    </div>
  );
}
