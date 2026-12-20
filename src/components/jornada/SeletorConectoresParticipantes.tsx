import { useId, useState } from "react";
import { rotuloConectorOuvir, type ConectorResponsavelOuvir } from "@/data/participantesOuvir";

export function SeletorConectoresParticipantes({
  ids, opcoes, conhecidos = [], carregando, erro, tentarNovamente, desabilitado, aoAlterar,
}: {
  ids: readonly string[];
  opcoes: readonly ConectorResponsavelOuvir[];
  conhecidos?: readonly ConectorResponsavelOuvir[];
  carregando: boolean;
  erro: boolean;
  tentarNovamente: () => void;
  desabilitado?: boolean;
  aoAlterar: (ids: string[]) => void;
}) {
  const id = useId();
  const [selecionado, setSelecionado] = useState("");
  const escolhidos = new Set(ids);
  const disponiveis = opcoes.filter(({ id: conectorId, tipo }) => tipo !== "autorizacao" && !escolhidos.has(conectorId));
  const selecionados = ids.map((conectorId) => opcoes.find(({ id: opcaoId }) => opcaoId === conectorId)
    ?? conhecidos.find(({ id: conhecidoId }) => conhecidoId === conectorId)
    ?? { id: conectorId, nome: "Conector selecionado anteriormente", nucleo: "Núcleo não disponível" });
  const limiteAtingido = ids.length >= 4;

  return <div className="space-y-3">
    <div className="flex items-center justify-between gap-3 text-sm">
      <label id={`${id}-label`} htmlFor={`${id}-select`} className="font-medium">Conectores que participaram com você</label>
      <span aria-live="polite" className="shrink-0 text-muted-foreground">{ids.length} de 4</span>
    </div>
    {selecionados.length ? <ul aria-label="Conectores selecionados" className="flex flex-wrap gap-2">
      {selecionados.map((conector) => <li key={conector.id} className="flex min-h-11 items-center gap-2 rounded-full border border-primary/20 bg-primary/5 py-1 pl-3 pr-1 text-sm">
        <span>{rotuloConectorOuvir(conector)}</span>
        <button type="button" disabled={desabilitado} className="min-h-11 min-w-11 rounded-full text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" aria-label={`Remover ${conector.nome}`} onClick={() => aoAlterar(ids.filter((item) => item !== conector.id))}>×</button>
      </li>)}
    </ul> : null}
    <select
      id={`${id}-select`}
      aria-labelledby={`${id}-label`}
      className="mt-1.5 min-h-11 w-full rounded-md border border-border/80 bg-surface px-3.5 py-2.5 text-sm"
      value={selecionado}
      disabled={desabilitado || limiteAtingido || carregando || erro}
      onChange={(event) => {
        const conectorId = event.target.value;
        if (!disponiveis.some(({ id: opcaoId }) => opcaoId === conectorId) || ids.length >= 4) return;
        aoAlterar([...ids, conectorId]);
        setSelecionado("");
      }}
    >
      <option value="" disabled>Selecione um Conector</option>
      {disponiveis.map((conector) => <option key={conector.id} value={conector.id}>{rotuloConectorOuvir(conector)}</option>)}
    </select>
    {limiteAtingido ? <p role="status" className="text-sm text-muted-foreground">Limite de 4 Conectores adicionais atingido.</p> : null}
    {carregando ? <p role="status" className="text-sm text-muted-foreground">Carregando Conectores…</p> : null}
    {erro ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar os Conectores. <button type="button" className="min-h-11 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" onClick={tentarNovamente}>Tentar novamente</button></p> : null}
    {!carregando && !erro && !disponiveis.length && !limiteAtingido ? <p role="status" className="text-sm text-muted-foreground">Nenhum Conector disponível.</p> : null}
  </div>;
}
