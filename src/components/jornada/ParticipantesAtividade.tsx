import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { diretorioParticipantes, idsDaSelecao, lerParticipantes, listarConectoresParticipantes, nomeConector, type FormaRealizacao, type IdentificacaoConector, type SelecaoParticipantes } from "@/lib/participantesAtividade";
import { diagnosticoSeguroConsultaConectores } from "@/data/erroConsultaConectores";
import { SeletorConectoresParticipantes } from "@/components/jornada/SeletorConectoresParticipantes";

async function consultarConectores() {
  const { data, error } = await supabase.rpc("diretorio_participantes_atividade");
  if (error) console.error("[Reconhecer] Falha ao consultar diretório de Conectores", diagnosticoSeguroConsultaConectores(error));
  if (error) throw new Error("Não foi possível consultar os Conectores.");
  return diretorioParticipantes.parse(data);
}

export function ParticipantesAtividade({ valor, aoAlterar, ocupado, erro, responsavelId, participantesConhecidos = [] }: {
  valor: SelecaoParticipantes;
  aoAlterar: (valor: SelecaoParticipantes) => void;
  ocupado: boolean;
  erro?: string | undefined;
  responsavelId: string;
  participantesConhecidos?: IdentificacaoConector[];
}) {
  const id = useId();
  const consulta = useQuery({
    queryKey: ["diretorio-participantes", responsavelId],
    queryFn: consultarConectores,
    staleTime: 60_000,
  });
  const responsavel = consulta.data?.responsavel;
  const opcoes = listarConectoresParticipantes(consulta.data?.opcoes ?? [], responsavelId);
  const ids = idsDaSelecao(valor);
  const conhecidos = participantesConhecidos;

  return (
    <fieldset disabled={ocupado} className="min-w-0 space-y-3 rounded-lg border border-border bg-surface/60 p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold text-primary">Participantes da atividade</legend>
      <div>
        <label htmlFor={`${id}-forma`} className="block text-sm font-medium">Forma de realização (obrigatório)</label>
        <select id={`${id}-forma`} value={valor.forma} className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-2" onChange={(e) => {
          const forma = e.target.value as FormaRealizacao | "";
          aoAlterar({ forma, participantesIds: [], participanteId: "" });
        }}>
          <option value="">Selecione</option>
          <option value="individual">Individual</option>
          <option value="dupla">Com outros Conectores</option>
        </select>
      </div>
      <div className="space-y-1 text-sm">
        <p className="font-medium">Conector responsável</p>
        {responsavel ? <p className="break-words">{nomeConector(responsavel)}</p> : null}
        {consulta.isPending ? <p role="status">Carregando identificação...</p> : null}
        {consulta.isError ? (
          <p role="alert">Não foi possível consultar os Conectores.{" "}
            <button type="button" className="underline" onClick={() => void consulta.refetch()}>Tentar novamente</button>
          </p>
        ) : null}
      </div>
      {valor.forma === "dupla" ? <SeletorConectoresParticipantes
        ids={ids}
        opcoes={opcoes.map((conector) => ({ ...conector, tipo: "perfil" as const }))}
        conhecidos={conhecidos.map((conector) => ({ ...conector, tipo: "perfil" as const }))}
        carregando={consulta.isPending}
        erro={consulta.isError}
        tentarNovamente={() => void consulta.refetch()}
        desabilitado={ocupado}
        aoAlterar={(participantesIds) => aoAlterar({ forma: valor.forma, participantesIds, participanteId: participantesIds[0] ?? "" })}
      /> : null}
      {erro ? <p role="alert" className="text-sm text-destructive">{erro}</p> : null}
    </fieldset>
  );
}

export function DetalhesParticipantesAtividade({ forma, identificacao }: { forma: string | null | undefined; identificacao: unknown }) {
  const participantes = lerParticipantes(identificacao);
  return (
    <div className="col-span-full min-w-0 space-y-1 break-words text-xs text-muted-foreground">
      <p>{forma === "dupla" ? "Com outros Conectores" : forma === "individual" ? "Individual" : "Forma de realização não informada"}</p>
      {participantes?.participantes.length ? <div><strong>Participantes:</strong><ol className="mt-1 list-inside list-decimal space-y-1">{participantes.participantes.map((participante, indice) => <li key={participante.id}>{indice === 0 ? "Responsável: " : ""}{nomeConector(participante)}</li>)}</ol></div> : null}
    </div>
  );
}
