import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Cartão compartilhado exibido antes do início dos questionários da Jornada. */
export function IntroQuestionario({
  titulo, descricao, instrucoes, pontosXp, mostrarInstrucoes = true, ocupado = false, aoVoltar, aoIniciar,
}: {
  titulo: string;
  descricao: string;
  instrucoes: ReactNode;
  pontosXp: number | null;
  mostrarInstrucoes?: boolean;
  ocupado?: boolean;
  aoVoltar?: () => void;
  aoIniciar: () => void;
}) {
  return <section className="panel mx-auto flex min-h-[22rem] w-full max-w-3xl flex-col gap-5 rounded-xl p-5 sm:min-h-[27rem] sm:p-7">
    <header className="rounded-lg border border-primary/20 bg-primary/5 p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Questionário</p>
      <h2 className="mt-1 font-brand-condensed text-2xl font-semibold">{titulo}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{descricao}</p>
    </header>
    {mostrarInstrucoes ? <section className="flex-1 space-y-2 text-sm leading-relaxed">
      <h3 className="font-semibold">Instruções para preenchimento</h3>
      {instrucoes}
    </section> : <div className="flex-1" aria-hidden="true" />}
    <p className="border-t border-border/60 pt-3 text-sm font-medium text-muted-foreground">
      {pontosXp === null ? "Dados de teste isolados. Sem XP oficial." : <><span className="font-semibold text-foreground">+{pontosXp} XP</span> após validação da Coordenação</>}
    </p>
    <footer className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
      {aoVoltar ? <Button type="button" variant="outline" className="min-h-11" onClick={aoVoltar}>Voltar</Button> : <span />}
      <Button type="button" className="min-h-11 sm:ml-auto" onClick={aoIniciar} disabled={ocupado}>Iniciar questionário <ArrowRight className="ml-2 h-4 w-4" /></Button>
    </footer>
  </section>;
}
