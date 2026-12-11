import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ConectorResponsavelOuvir } from "@/data/participantesOuvir";
import { supabase } from "@/integrations/supabase/client";
import { buscarConectores, diretorioParticipantes, lerParticipantes, nomeConector, type FormaRealizacao, type SelecaoParticipantes } from "@/lib/participantesAtividade";
import { diagnosticoSeguroConsultaConectores } from "@/data/erroConsultaConectores";

async function consultarConectores() {
  const { data, error } = await supabase.rpc("diretorio_participantes_atividade");
  if (error) console.error("[Reconhecer] Falha ao consultar diretório de Conectores", diagnosticoSeguroConsultaConectores(error));
  if (error) throw new Error("Não foi possível consultar os Conectores.");
  return diretorioParticipantes.parse(data);
}

export function ParticipantesAtividade({ valor, aoAlterar, ocupado, erro, responsavelId, carregarDiretorio }: {
  valor: SelecaoParticipantes;
  aoAlterar: (valor: SelecaoParticipantes) => void;
  ocupado: boolean;
  erro?: string | undefined;
  responsavelId: string;
  carregarDiretorio?: () => Promise<ConectorResponsavelOuvir[]>;
}) {
  const id = useId();
  const [busca, setBusca] = useState("");
  const consulta = useQuery({
    queryKey: ["diretorio-participantes", responsavelId, carregarDiretorio ? "autorizado" : "atividade"],
    queryFn: async () => {
      if (!carregarDiretorio) return consultarConectores();
      const diretorio = await carregarDiretorio();
      // Somente perfis possuem user_id real aceito pela FK e pela validação do salvamento.
      const perfis = diretorio.filter(({ tipo }) => tipo !== "autorizacao");
      return {
        responsavel: perfis.find(({ id }) => id === responsavelId) ?? null,
        opcoes: perfis,
      };
    },
    staleTime: 60_000,
  });
  const responsavel = consulta.data?.responsavel;
  const opcoes = consulta.data?.opcoes ?? [];
  const encontradas = buscarConectores(opcoes, responsavelId, busca);
  const escolhido = opcoes.find((opcao) => opcao.id === valor.participanteId);

  return (
    <fieldset disabled={ocupado} className="min-w-0 space-y-3 rounded-lg border border-border bg-surface/60 p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold text-primary">Participantes da atividade</legend>
      <div>
        <label htmlFor={`${id}-forma`} className="block text-sm font-medium">Forma de realização (obrigatório)</label>
        <select id={`${id}-forma`} value={valor.forma} className="mt-1 min-h-11 w-full rounded-md border border-border bg-background px-2" onChange={(e) => {
          const forma = e.target.value as FormaRealizacao | "";
          setBusca("");
          aoAlterar({ forma, participanteId: "" });
        }}>
          <option value="">Selecione</option>
          <option value="individual">Individual</option>
          <option value="dupla">Em dupla</option>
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
      {valor.forma === "dupla" ? (
        <div className="space-y-2">
          <label htmlFor={`${id}-busca`} className="block text-sm font-medium">Buscar por nome ou Núcleo</label>
          <input id={`${id}-busca`} type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className="min-h-11 w-full rounded-md border border-border bg-background px-2" />
          <label htmlFor={`${id}-participante`} className="block text-sm font-medium">Conector participante (obrigatório)</label>
          <select id={`${id}-participante`} disabled={!consulta.data} value={valor.participanteId} className="min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2" onChange={(e) => aoAlterar({ ...valor, participanteId: e.target.value })}>
            <option value="">Selecione um Conector</option>
            {escolhido && !encontradas.some((opcao) => opcao.id === escolhido.id) ? (
              <option value={escolhido.id}>{nomeConector(escolhido)}</option>
            ) : null}
            {encontradas.map((opcao) => <option key={opcao.id} value={opcao.id}>{nomeConector(opcao)}</option>)}
          </select>
          {escolhido ? <p className="break-words text-sm text-muted-foreground">Selecionado: {nomeConector(escolhido)}</p> : null}
          {consulta.data && !encontradas.length ? <p role="status" className="text-sm text-muted-foreground">Nenhum Conector encontrado.</p> : null}
        </div>
      ) : null}
      {erro ? <p role="alert" className="text-sm text-destructive">{erro}</p> : null}
    </fieldset>
  );
}

export function DetalhesParticipantesAtividade({ forma, identificacao }: { forma: string | null | undefined; identificacao: unknown }) {
  const participantes = lerParticipantes(identificacao);
  return (
    <div className="col-span-full min-w-0 space-y-1 break-words text-xs text-muted-foreground">
      <p>{forma === "dupla" ? "Em dupla" : forma === "individual" ? "Individual" : "Forma de realização não informada"}</p>
      {participantes ? <p><strong>Responsável:</strong> {nomeConector(participantes.responsavel)}</p> : null}
      {participantes?.participante ? <p><strong>Participante:</strong> {nomeConector(participantes.participante)}</p> : null}
    </div>
  );
}
