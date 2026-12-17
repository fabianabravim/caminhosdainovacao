import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Moldura comum para início, progresso e navegação dos questionários da Jornada. */
export function QuestionarioFluxo({
  titulo, descricao, instrucoes, etapas, etapa, iniciado, aoIniciar, aoSelecionarEtapa,
  aoVoltar, aoAvancar, acaoRascunho, acaoFinal, textoFinalizar, ocupado = false, desabilitadaEtapa, children,
}: {
  titulo: string;
  descricao: string;
  instrucoes: ReactNode;
  etapas: readonly string[];
  etapa: number;
  iniciado: boolean;
  aoIniciar: () => void;
  aoSelecionarEtapa: (etapa: number) => void;
  aoAvancar?: () => void;
  aoVoltar?: () => void;
  acaoRascunho?: ReactNode;
  acaoFinal?: ReactNode;
  textoFinalizar: string;
  ocupado?: boolean;
  desabilitadaEtapa?: (etapa: number) => boolean;
  children: ReactNode;
}) {
  if (!iniciado) return <section className="panel mx-auto w-full max-w-3xl space-y-5 rounded-xl p-5 sm:p-7">
    <header className="rounded-lg border border-primary/20 bg-primary/5 p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Questionário</p>
      <h2 className="mt-1 font-brand-condensed text-2xl font-semibold">{titulo}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{descricao}</p>
    </header>
    <section className="space-y-2 text-sm leading-relaxed">
      <h3 className="font-semibold">Instruções para preenchimento</h3>
      {instrucoes}
    </section>
    <div className="flex justify-end">
      {aoVoltar ? <Button type="button" variant="outline" onClick={aoVoltar}>Voltar</Button> : null}
      <Button type="button" className="ml-auto min-h-11" onClick={aoIniciar} disabled={ocupado}>Iniciar questionário <ArrowRight className="ml-2 h-4 w-4" /></Button>
    </div>
  </section>;

  const percentual = Math.round(((etapa + 1) / etapas.length) * 100);
  const ultimaEtapa = etapa === etapas.length - 1;
  return <div className="space-y-4">
    <header className="rounded-lg border border-primary/20 bg-primary/5 p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Questionário · {etapa + 1} de {etapas.length}</p>
      <h2 className="mt-1 font-brand-condensed text-2xl font-semibold">{titulo}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{descricao}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-primary/10" role="progressbar" aria-label="Progresso do questionário" aria-valuemin={0} aria-valuemax={etapas.length} aria-valuenow={etapa + 1}>
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percentual}%` }} />
      </div>
    </header>
    <nav aria-label="Etapas do questionário" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {etapas.map((nome, indice) => <Button key={`${indice}-${nome}`} type="button" variant={etapa === indice ? "default" : "outline"} aria-current={etapa === indice ? "step" : undefined} disabled={ocupado || desabilitadaEtapa?.(indice)} onClick={() => aoSelecionarEtapa(indice)} className="h-auto min-h-11 justify-start whitespace-normal text-left">
        <span className="mr-2 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current text-xs">{indice + 1}</span>{nome}
      </Button>)}
    </nav>
    <section className="panel min-w-0 space-y-5 rounded-lg p-4 sm:p-6">{children}</section>
    <footer className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap gap-2">{aoVoltar ? <Button type="button" variant="outline" disabled={ocupado} onClick={aoVoltar}>Cancelar</Button> : null}{acaoRascunho}</div>
      <div className="flex justify-end gap-2">
        {etapa > 0 ? <Button type="button" variant="outline" disabled={ocupado} onClick={() => aoSelecionarEtapa(etapa - 1)}><ArrowLeft className="mr-2 h-4 w-4" />Voltar</Button> : null}
        {!ultimaEtapa ? <Button type="button" disabled={ocupado || desabilitadaEtapa?.(etapa + 1)} onClick={() => aoAvancar ? aoAvancar() : aoSelecionarEtapa(etapa + 1)}>Avançar<ArrowRight className="ml-2 h-4 w-4" /></Button>
          : acaoFinal ?? <Button type="submit" disabled={ocupado}><Check className="mr-2 h-4 w-4" />{textoFinalizar}</Button>}
      </div>
    </footer>
  </div>;
}
