import { AlertCircle, CheckCircle2, Clock3, LoaderCircle } from "lucide-react";
import { Link } from "@tanstack/react-router";

export type JornadaPendencia = {
  id: string;
  nome: string;
  aguardandoAnalise: number;
};

type Props = {
  carregando: boolean;
  falha: boolean;
  total: number | undefined;
  parcial: boolean;
  jornadas: JornadaPendencia[];
  aoTentarNovamente: () => void;
};

const destinoCentral = "/admin-mapeamentos" as const;

export function FaixaPendenciasJornada({ carregando, falha, total, parcial, jornadas, aoTentarNovamente }: Props) {
  if (carregando) {
    return <section role="status" aria-label="Carregando pendências por jornada" className="panel flex min-h-20 items-center gap-3 rounded-2xl p-4 sm:p-5">
      <LoaderCircle className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">Carregando pendências…</p>
    </section>;
  }

  if (falha || total === undefined) {
    return <section role="alert" className="panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex items-center gap-3">
        <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
        <h2 className="font-semibold">Falha ao carregar</h2>
      </div>
      <button type="button" onClick={aoTentarNovamente} className="tap inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-input px-4 text-sm font-semibold hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto">
        Tentar novamente
      </button>
    </section>;
  }

  if (total === 0 && !parcial) {
    return <section aria-labelledby="titulo-pendencias" className="panel flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-center gap-3">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <h2 id="titulo-pendencias" className="font-semibold">Nenhum registro aguardando análise</h2>
      </div>
      <Link to={destinoCentral} className="tap inline-flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto">
        Abrir Central de aprovações
      </Link>
    </section>;
  }

  if (total === 0) {
    return <section aria-labelledby="titulo-pendencias" className="panel flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div>
          <h2 id="titulo-pendencias" className="font-semibold">Dados parciais: não foi possível confirmar as pendências</h2>
          <p className="mt-1 text-sm text-muted-foreground">Não há registros pendentes nas fontes disponíveis; outras fontes não puderam ser consultadas.</p>
        </div>
      </div>
      <Link to={destinoCentral} className="tap inline-flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto">
        Abrir Central de aprovações
      </Link>
    </section>;
  }

  const quantidade = total.toLocaleString("pt-BR");
  const jornadasComPendencia = jornadas.filter((jornada) => jornada.aguardandoAnalise > 0);
  return <section aria-labelledby="titulo-pendencias" className="flex flex-col gap-4 rounded-2xl border border-border border-l-4 border-l-primary bg-primary/5 p-4 sm:p-5">
    <div className="flex min-w-0 items-start gap-3">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div>
        <h2 id="titulo-pendencias" className="font-semibold">{quantidade} {total === 1 ? "registro" : "registros"} aguardando análise</h2>
        {parcial ? <p className="mt-1 text-sm font-medium text-muted-foreground">Contagem parcial: algumas fontes não estão disponíveis.</p> : null}
      </div>
    </div>
    {jornadasComPendencia.length ? <div className="flex flex-wrap gap-2" aria-label="Jornadas com pendências">
      {jornadasComPendencia.map((jornada) => <span key={jornada.id} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#7A5300]/30 px-3 text-sm font-semibold whitespace-nowrap" style={{ color: "#7A5300", backgroundColor: "#FDF0CC" }}>
        <Clock3 className="h-4 w-4" aria-hidden="true" />{jornada.nome}: {jornada.aguardandoAnalise} aguardando análise
      </span>)}
    </div> : null}
    <Link to={destinoCentral} className="tap inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-fit">
      Abrir Central de aprovações
    </Link>
  </section>;
}
