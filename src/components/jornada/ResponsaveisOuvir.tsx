import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { rotuloConectorOuvir, type IdentificacaoOuvir } from "@/data/participantesOuvir";
import { listarResponsaveisEntrevistaOuvir } from "@/lib/ouvir.functions";
import { SeletorConectoresParticipantes } from "@/components/jornada/SeletorConectoresParticipantes";

export function ResponsaveisOuvir({
  identificacao,
  aoAlterar,
  userId,
  participantesIds,
  aoAlterarParticipantes,
  ocupado = false,
}: {
  identificacao: IdentificacaoOuvir;
  aoAlterar: (campo: string, valor: string) => void;
  userId: string;
  participantesIds: string[];
  aoAlterarParticipantes: (ids: string[]) => void;
  ocupado?: boolean;
}) {
  const id = useId();
  const carregarDiretorio = useServerFn(listarResponsaveisEntrevistaOuvir);
  const consulta = useQuery({
    queryKey: ["responsaveis-entrevista-ouvir", userId],
    queryFn: () => carregarDiretorio(),
    staleTime: 60_000,
  });
  const forma = identificacao["forma_realizacao"] ?? "";
  const lista = (consulta.data ?? [])
    .filter((conector) => conector.tipo === "perfil" && conector.id !== userId)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
  const autor = (consulta.data ?? []).find((conector) => conector.tipo === "perfil" && conector.id === userId);
  const selecionados = participantesIds.flatMap((participanteId) => {
    const ativo = lista.find(({ id: conectorId }) => conectorId === participanteId);
    if (ativo) return [ativo];
    return [{ id: participanteId, nome: "Conector selecionado anteriormente", nucleo: "Núcleo não disponível", tipo: "perfil" as const }];
  });
  function definirForma(valor: string) {
    aoAlterar("forma_realizacao", valor);
    if (valor !== "dupla") aoAlterarParticipantes([]);
  }

  return (
    <fieldset disabled={ocupado} className="min-w-0 space-y-3 rounded-lg border border-border bg-surface/60 p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold text-primary">Forma de realização</legend>
      <label htmlFor={`${id}-forma`} className="block text-sm font-medium">
        Forma de realização <span className="text-destructive" aria-hidden="true">*</span>
        <select id={`${id}-forma`} className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3" value={forma} onChange={(event) => definirForma(event.target.value)} required>
          <option value="">Selecione</option>
          <option value="individual">Individual</option>
          <option value="dupla">Com outros Conectores</option>
        </select>
      </label>

      {forma === "individual" ? (
        <div className="text-sm" aria-live="polite">
          <p className="font-medium">Conector responsável</p>
          {autor ? <p>{rotuloConectorOuvir(autor)}</p> : consulta.isPending ? <p role="status">Carregando identificação…</p>
            : <p role="alert" className="text-destructive">Não foi possível identificar o Conector autenticado.</p>}
        </div>
      ) : null}

      {forma === "dupla" ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Autor da entrevista: {autor ? rotuloConectorOuvir(autor) : "Conector autenticado"}</p>
          <SeletorConectoresParticipantes
            ids={participantesIds}
            opcoes={lista}
            conhecidos={selecionados}
            carregando={consulta.isPending}
            erro={consulta.isError}
            tentarNovamente={() => void consulta.refetch()}
            desabilitado={ocupado}
            aoAlterar={aoAlterarParticipantes}
          />
        </div>
      ) : null}
    </fieldset>
  );
}
