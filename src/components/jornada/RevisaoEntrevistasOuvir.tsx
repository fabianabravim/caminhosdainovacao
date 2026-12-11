import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { RelatorioEntrevistaOuvir } from "@/components/jornada/RelatorioEntrevistaOuvir";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { avaliarEntrevistaOuvir, listarPendentesOuvir } from "@/lib/ouvir.functions";

export function RevisaoEntrevistasOuvir() {
  const { perfil } = useMeuNucleo();
  const [justificativas, setJustificativas] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const listar = useServerFn(listarPendentesOuvir);
  const avaliar = useServerFn(avaliarEntrevistaOuvir);
  const consulta = useQuery({ queryKey: ["entrevistas-ouvir", "pendentes"], queryFn: () => listar(), enabled: perfil.perfil !== "CONECTOR" });

  async function decidir(id: string, decisao: "aprovada" | "ajustes_solicitados") {
    const justificativa = justificativas[id]?.trim() ?? "";
    if (decisao === "ajustes_solicitados" && !justificativa) {
      setAviso("Informe a justificativa para devolver a entrevista para correção.");
      return;
    }
    setAviso(null);
    setOcupado(id);
    try {
      await avaliar({ data: { entrevistaId: id, decisao, justificativa } });
      setAviso(decisao === "aprovada" ? "Entrevista aprovada e concluída." : "Entrevista devolvida para correção. O histórico foi preservado.");
      await queryClient.invalidateQueries({ queryKey: ["entrevistas-ouvir", "pendentes"] });
      await queryClient.invalidateQueries({ queryKey: ["entrevistas-ouvir"] });
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "Não foi possível registrar a avaliação.");
    } finally {
      setOcupado(null);
    }
  }

  if (perfil.perfil === "CONECTOR") return <p className="panel rounded-lg p-6 text-sm text-muted-foreground">A validação é restrita à Coordenação e à Administração.</p>;
  return (
    <div className="space-y-4">
      {aviso ? <p role="status" className="rounded-md border border-border bg-surface p-3 text-sm">{aviso}</p> : null}
      {consulta.isLoading ? <p className="panel rounded-lg p-5 text-sm text-muted-foreground">Carregando entrevistas…</p> : consulta.error ? <p role="alert" className="panel rounded-lg p-5 text-sm text-destructive">{consulta.error.message}</p> : consulta.data?.length ? consulta.data.map((entrevista) => (
        <article key={entrevista.id} className="panel space-y-4 rounded-lg p-4 sm:p-5">
          <RelatorioEntrevistaOuvir entrevista={entrevista} />
          <label className="block text-sm font-medium" htmlFor={`justificativa-${entrevista.id}`}>Justificativa ou orientações para correção
            <textarea id={`justificativa-${entrevista.id}`} className="mt-1.5 min-h-24 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm" maxLength={12000} value={justificativas[entrevista.id] ?? ""} onChange={(event) => setJustificativas((atual) => ({ ...atual, [entrevista.id]: event.target.value }))} />
          </label>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={ocupado === entrevista.id} onClick={() => void decidir(entrevista.id, "ajustes_solicitados")}>Devolver para correção</Button>
            <Button type="button" disabled={ocupado === entrevista.id} onClick={() => void decidir(entrevista.id, "aprovada")}>{ocupado === entrevista.id ? "Registrando…" : "Aprovar entrevista"}</Button>
          </div>
        </article>
      )) : <div className="panel rounded-lg p-6 text-center"><p className="font-semibold">Nenhuma entrevista pendente</p><p className="mt-1 text-sm text-muted-foreground">Novos envios aparecerão aqui para validação.</p></div>}
    </div>
  );
}
