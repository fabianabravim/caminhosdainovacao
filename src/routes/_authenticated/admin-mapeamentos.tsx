import { useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { ConsultarEvidenciasFotograficas } from "@/components/jornada/EvidenciasFotograficas";
import { RevisaoSuportes } from "@/components/jornada/RevisaoSuportes";
import { DetalhesParticipantesAtividade } from "@/components/jornada/ParticipantesAtividade";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { tiposAmbiente } from "@/data/mapeamentoAmbiente";
import {
  listarMapeamentosPendentes,
  revisarMapeamentoAmbiente,
  souCoordenacaoOuAdministrador,
} from "@/lib/admin.functions";
import { ConteudoRespostas } from "@/components/jornada/ConteudoRespostasMapeamento";

export const Route = createFileRoute("/_authenticated/admin-mapeamentos")({
  head: () => ({
    meta: [
      { title: "Revisão de ambientes — ROTA da Inovação" },
      {
        name: "description",
        content: "Revisão de mapeamentos de ambientes de inovação enviados pelos Conectores.",
      },
    ],
  }),
  component: RevisaoMapeamentosPage,
});

function RevisaoMapeamentosPage() {
  const verificar = useServerFn(souCoordenacaoOuAdministrador);
  const permissao = useQuery({
    queryKey: ["mapeamentos", "pode-revisar"],
    queryFn: () => verificar(),
  });
  if (permissao.isLoading)
    return (
      <AppShell titulo="Revisão de ambientes" mostrarPontos={false}>
        <p className="py-12 text-center text-sm text-muted-foreground">Verificando permissões…</p>
      </AppShell>
    );
  if (!permissao.data?.podeRevisar) return <Navigate to="/jornada" replace />;
  return <RevisaoMapeamentos podeRevisarSuporte={permissao.data.podeRevisarSuporte} />;
}

type RevisaoItem = Awaited<ReturnType<typeof listarMapeamentosPendentes>>["mapeamentos"][number];

function RevisaoMapeamentos({ podeRevisarSuporte }: { podeRevisarSuporte: boolean }) {
  const listar = useServerFn(listarMapeamentosPendentes);
  const revisar = useServerFn(revisarMapeamentoAmbiente);
  const cache = useQueryClient();
  const [comentarios, setComentarios] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const consulta = useQuery({ queryKey: ["mapeamentos", "pendentes"], queryFn: () => listar() });

  async function decidir(item: RevisaoItem, aprovar: boolean) {
    setAviso(null);
    const comentario = comentarios[item.id]?.trim() ?? "";
    if (!aprovar && !comentario) {
      setAviso("Informe os ajustes solicitados antes de devolver o cadastro.");
      return;
    }
    setOcupado(item.id);
    try {
      await revisar({ data: { id: item.id, aprovar, comentario } });
      setAviso(
        aprovar
          ? "Ambiente aprovado. Os 50 pontos foram concedidos uma única vez."
          : "Ajustes solicitados. O histórico de revisão foi preservado.",
      );
      await cache.invalidateQueries({ queryKey: ["mapeamentos", "pendentes"] });
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "Não foi possível registrar a decisão.");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <AppShell
      titulo="Revisão de mapeamentos"
      subtitulo="Coordenação"
      mostrarPontos={false}
      ampla
      jornadaResponsiva
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Reconhecer · Dados Secundários
            </p>
            <h2 className="mt-1 font-brand-condensed text-2xl font-semibold">
              Mapeamentos para revisão
            </h2>
          </div>
          <Link
            to="/coordenacao"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Área da Coordenação
          </Link>
        </div>

        {aviso ? (
          <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
            {aviso}
          </p>
        ) : null}
        {consulta.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Carregando envios…</p>
        ) : null}
        {consulta.error ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {consulta.error.message}
          </p>
        ) : null}
        {!consulta.isLoading && !consulta.error && !consulta.data?.mapeamentos.length ? (
          <p className="panel rounded-lg p-5 text-sm text-muted-foreground">
            Não há mapeamentos aguardando revisão.
          </p>
        ) : null}

        <ul className="space-y-4">
          {consulta.data?.mapeamentos.map((item) => (
            <li key={item.id} className="panel min-w-0 space-y-4 rounded-lg p-4 sm:p-6">
              <header className="border-b border-border/60 pb-3">
                <h3 className="break-words text-lg font-semibold">{item.nome}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.municipio} ·{" "}
                  {tiposAmbiente.find((tipo) => tipo.value === item.tipo)?.label ?? item.tipo}
                </p>
                {item.possivel_duplicado ? (
                  <p className="mt-2 rounded-md border border-amber-400/40 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Possível duplicidade: outro registro tem o mesmo nome, município e tipo.
                    Verifique antes da aprovação.
                  </p>
                ) : null}
              </header>

              <ConteudoRespostas resposta={item.resposta} tipo={item.tipo} />
              <DetalhesParticipantesAtividade forma={item.forma_realizacao} identificacao={item.participantes_identificacao} />
              <ConsultarEvidenciasFotograficas ids={item.evidencias_ids ?? []} />

              <div className="space-y-2 border-t border-border/60 pt-4">
                <label htmlFor={`comentario-${item.id}`} className="text-sm font-medium">
                  Comentário da Coordenação
                </label>
                <Textarea
                  id={`comentario-${item.id}`}
                  value={comentarios[item.id] ?? ""}
                  onChange={(event) =>
                    setComentarios((atual) => ({ ...atual, [item.id]: event.target.value }))
                  }
                  maxLength={2000}
                  placeholder="Necessário para solicitar ajustes."
                  className="min-h-24"
                />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={ocupado === item.id}
                    onClick={() => void decidir(item, false)}
                    className="min-h-11"
                  >
                    Solicitar ajustes
                  </Button>
                  <Button
                    type="button"
                    disabled={ocupado === item.id}
                    onClick={() => void decidir(item, true)}
                    className="min-h-11"
                  >
                    Aprovar e conceder 50 pontos
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {podeRevisarSuporte ? <RevisaoSuportes /> : null}
      </div>
    </AppShell>
  );
}
