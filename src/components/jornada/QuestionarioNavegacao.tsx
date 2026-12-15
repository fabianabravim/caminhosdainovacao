import { Button } from "@/components/ui/button";

export type EtapaQuestionario = { id: number; nome: string };

/** Navegação comum para etapas de instrumentos de coleta. */
export function QuestionarioNavegacao({ etapas, atual, aoSelecionar, desabilitada }: {
  etapas: readonly EtapaQuestionario[];
  atual: number;
  aoSelecionar: (etapa: number) => void;
  desabilitada?: (etapa: number) => boolean;
}) {
  return <nav aria-label="Etapas do questionário" className="grid gap-2 sm:grid-cols-3">
    {etapas.map((etapa) => <Button key={etapa.id} type="button" variant={atual === etapa.id ? "default" : "outline"}
      aria-current={atual === etapa.id ? "step" : undefined} disabled={desabilitada?.(etapa.id)}
      onClick={() => aoSelecionar(etapa.id)} className="h-auto min-h-11 justify-start whitespace-normal text-left">
      <span className="mr-2 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current text-xs">{etapa.id}</span>{etapa.nome}
    </Button>)}
  </nav>;
}

export function QuestionarioCabecalho({ instrumento, titulo, descricao }: { instrumento: string; titulo: string; descricao?: string }) {
  return <header className="rounded-lg border border-primary/20 bg-primary/5 p-4 sm:p-5">
    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{instrumento}</p>
    <h2 className="mt-1 font-brand-condensed text-2xl font-semibold">{titulo}</h2>
    {descricao ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{descricao}</p> : null}
  </header>;
}
