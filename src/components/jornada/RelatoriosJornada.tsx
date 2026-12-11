import { useMeuNucleo } from "@/context/meuNucleoBase";
import { useRegistroAtividade } from "@/components/jornada/registroAtividadeBase";
import { Button } from "@/components/ui/button";
import { estiloStatusAtividade } from "@/data/atividades.config";
import type { StatusAtividade } from "@/types";

const statusRelatorioLabel: Record<StatusAtividade, string> = {
  rascunho: "Pendente",
  enviada: "Enviado",
  em_validacao: "Em análise",
  aprovada: "Aprovado",
  ajustes_solicitados: "Ajustes solicitados",
};

export function RelatoriosJornada() {
  const { atividades, indicadoresIndividuais, perfil } = useMeuNucleo();
  const { abrir } = useRegistroAtividade();
  const relatorios = atividades.filter((a) => a.tipoId === "relatorio" && (perfil.perfil !== "CONECTOR" || a.conectorId === perfil.userId));

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-primary">Entregas formais</p>
          <h3 className="mt-1 text-xl font-semibold">Relatórios e entregas</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">Consulte os relatórios existentes e acompanhe a análise.</p>
        </div>
        {perfil.perfil !== "CONECTOR" ? (
          <Button type="button" onClick={() => abrir({ tipoId: "relatorio" })} className="tap panel-glow h-auto w-full rounded-full px-4 py-2.5 text-sm font-semibold sm:w-auto">
            + Novo Relatório
          </Button>
        ) : null}
      </div>

      {perfil.perfil !== "CONECTOR" ? (
        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-3">
          {indicadoresIndividuais.slice(0, 3).map((indicador) => (
            <div key={indicador.id} className="panel flex min-w-0 items-center gap-2.5 rounded-lg border-l-4 border-l-primary/30 px-3.5 py-3">
              <span className="shrink-0 text-base" aria-hidden>{indicador.icone}</span>
              <p className="text-xs font-medium text-foreground [overflow-wrap:anywhere]">{indicador.rotulo}</p>
            </div>
          ))}
        </div>
      ) : null}

      {relatorios.length === 0 ? (
        <div className="panel topo-lines rounded-lg border-dashed p-8 text-center">
          <p className="font-display text-sm font-semibold">Nenhuma entrega registrada ainda</p>
        </div>
      ) : (
        <div className="panel min-w-0 overflow-hidden rounded-lg">
          <div className="hidden grid-cols-[minmax(8rem,1fr)_7rem_8rem_minmax(10rem,1.5fr)] gap-3 border-b border-border/60 bg-surface/60 px-4 py-2.5 text-[0.64rem] font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Competência / Período</span><span>Data de envio</span><span>Status</span><span>Resultado da análise</span>
          </div>
          <ul className="min-w-0 divide-y divide-border/50">
            {relatorios.map((relatorio) => (
              <li key={relatorio.id} className="grid min-w-0 grid-cols-1 gap-2 p-4 md:grid-cols-[minmax(8rem,1fr)_7rem_8rem_minmax(10rem,1.5fr)] md:items-center md:gap-3">
                <p className="font-display text-sm font-semibold [overflow-wrap:anywhere]">{relatorio.titulo}</p>
                <p className="text-[0.72rem] text-muted-foreground">{relatorio.data ? new Date(`${relatorio.data}T12:00:00`).toLocaleDateString("pt-BR") : "—"}</p>
                <span className={`w-fit rounded-full border px-2.5 py-0.5 text-[0.64rem] font-semibold ${estiloStatusAtividade[relatorio.status]}`}>
                  {statusRelatorioLabel[relatorio.status]}
                </span>
                <p className="text-[0.72rem] text-muted-foreground">
                  {relatorio.status === "rascunho" ? "Aguardando envio" : relatorio.status === "enviada" ? "Enviado para acompanhamento" : relatorio.status === "ajustes_solicitados" ? "Ajustes indicados pela Coordenação" : relatorio.status === "aprovada" ? "Relatório aprovado" : "Aguardando análise"}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
