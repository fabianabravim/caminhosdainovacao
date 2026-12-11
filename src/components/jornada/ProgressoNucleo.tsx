import { useMeuNucleo } from "@/context/meuNucleoBase";

export function ProgressoNucleo() {
  const { atividades, indicadoresTerritoriais } = useMeuNucleo();
  const aprovadas = atividades.filter((atividade) =>
    !atividade.demonstrativo
    && atividade.status === "aprovada"
    && (atividade.missaoId ?? atividade.missoesRelacionadas[0]),
  );

  return (
    <section className="panel panel-glow min-w-0 rounded-lg p-4 sm:p-5">
      <h3 className="font-semibold">Atuação territorial</h3>
      <p className="mt-1 text-sm text-muted-foreground">Indicadores dos registros aprovados do Núcleo.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {indicadoresTerritoriais.map((indicador) => (
          <div key={indicador.id} className="min-w-0 rounded-xl border border-border/60 bg-surface/60 px-3 py-2.5">
            <p className="text-xl font-semibold leading-none">
              {aprovadas.filter((atividade) => atividade.fonteContribuicao === indicador.fonte).length}
            </p>
            <p className="mt-1 break-words text-[0.68rem] uppercase tracking-wide text-muted-foreground">
              <span aria-hidden>{indicador.icone}</span> {indicador.rotulo}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
