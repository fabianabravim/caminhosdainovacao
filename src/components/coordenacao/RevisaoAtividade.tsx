import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { missaoTerritorialMap } from "@/data/missoes.config";
import { supabase } from "@/integrations/supabase/client";
import type { RegistroAprovacao } from "@/data/centralAprovacoes.jornadas";
import { DetalhesParticipantesAtividade } from "@/components/jornada/ParticipantesAtividade";

export function RevisaoAtividade({ registro, onReviewed }: { registro: RegistroAprovacao; onReviewed?: () => void }) {
  const [decisao, setDecisao] = useState<boolean | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const cache = useQueryClient();
  const missao = missaoTerritorialMap[registro.missaoId ?? ""];
  const xp = missao?.pontuacaoOficial ? missao.pontuacao : undefined;

  async function confirmar() {
    if (decisao === null || salvando) return;
    setSalvando(true);
    setMensagem(null);
    try {
      const { error } = await supabase.rpc("revisar_atividade_conector", { p_id: registro.id, p_aprovar: decisao });
      if (error) throw error;
      setMensagem(decisao ? "Atividade aprovada." : "Ajustes solicitados ao Conector.");
      setDecisao(null);
      await cache.invalidateQueries({ queryKey: ["coordenacao", "central-aprovacoes", "atividades"] });
      onReviewed?.();
    } catch {
      setMensagem("Não foi possível registrar a decisão. Atualize a fila e tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return <article className="panel space-y-4 rounded-lg p-4">
    <DetalhesParticipantesAtividade forma={registro.formaRealizacao} identificacao={registro.participantesIdentificacao} />
    <p className="text-sm">Esta atividade é revisada pela RPC existente. {missao?.legado ? "Missão legada: este registro não concede XP oficial." : xp === undefined ? "A pontuação oficial desta missão não está configurada." : `A aprovação concede ${xp} XP por registro aprovado.`}</p>
    <label className="block space-y-2 text-sm font-medium">Motivo dos ajustes<textarea disabled aria-describedby="atividade-motivo-aviso" className="min-h-20 w-full rounded-md border bg-muted p-2" placeholder="Indisponível nesta versão" /></label>
    <p id="atividade-motivo-aviso" className="text-sm text-muted-foreground">O Conector verá apenas a situação Ajustes solicitados. Histórico indisponível para atividades nesta versão.</p>
    {mensagem ? <p role="status">{mensagem}</p> : null}
    <div className="flex flex-wrap gap-2"><Button className="min-h-11" onClick={() => setDecisao(true)}>Aprovar</Button><Button className="min-h-11" variant="outline" onClick={() => setDecisao(false)}>Solicitar ajustes</Button></div>
    <AlertDialog open={decisao !== null} onOpenChange={(open) => { if (!open && !salvando) setDecisao(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{decisao ? "Confirmar aprovação" : "Confirmar solicitação de ajustes"}</AlertDialogTitle><AlertDialogDescription>{decisao ? xp === undefined ? "Não há pontuação configurada para esta missão. Confirmar aprovação?" : `A missão concede ${xp} pontos por registro aprovado. Confirmar aprovação?` : "O Conector verá apenas a situação Ajustes solicitados. O Histórico é indisponível para atividades nesta versão. Confirmar?"}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Voltar</AlertDialogCancel><AlertDialogAction disabled={salvando} onClick={(event) => { event.preventDefault(); void confirmar(); }}>{salvando ? "Salvando…" : "Confirmar"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </article>;
}
