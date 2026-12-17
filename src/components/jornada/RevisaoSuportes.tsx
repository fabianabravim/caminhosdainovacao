import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { revisarSuporte } from "@/lib/admin.functions";
import { consultarSuporte, type SuporteRegistro } from "@/lib/mapeamentoSuporte.browser";
import { DetalhesSuporte } from "./MapeamentoSuporte";
import { tiposSuporte } from "@/data/mapeamentoSuporte";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { missaoTerritorialMap } from "@/data/missoes.config";

export function RevisaoSuportes({ registroId, onReviewed }: { registroId?: string; onReviewed?: () => void }) {
  const [selecionado, setSelecionado] = useState<SuporteRegistro | null>(null);
  const [comentario, setComentario] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [confirmacao, setConfirmacao] = useState<boolean | null>(null);
  const revisar = useServerFn(revisarSuporte);
  const lista = useQuery({ queryKey: ["suportes", "revisao"], retry: false, queryFn: async () => {
    const { data, error } = await supabase.from("mapeamentos_suportes").select("*")
      .eq("status", "em_validacao").order("enviado_em", { ascending: true });
    if (error) throw Error("Não foi possível carregar a fila de suporte.");
    return data;
  } });
  useEffect(() => {
    if (!registroId || !lista.data) return;
    const item = lista.data.find((registro) => registro.id === registroId);
    if (item) setSelecionado(item);
  }, [registroId, lista.data]);
  const detalhe = useQuery({ queryKey: ["suportes", "revisao", selecionado?.id, selecionado?.versao_atual],
    enabled: Boolean(selecionado), retry: false,
    queryFn: () => selecionado ? consultarSuporte(selecionado) : Promise.reject(Error("Selecione um cadastro.")),
  });
  async function decidir(aprovar: boolean) {
    if (!selecionado || ocupado || !detalhe.data) return;
    if (!aprovar && !comentario.trim()) { setAviso("Informe os ajustes solicitados ao Conector."); return; }
    setOcupado(true);
    setAviso("");
    try {
      await revisar({ data: { id: selecionado.id, versao: selecionado.versao_atual, aprovar, comentario } });
      setAviso(aprovar ? `Suporte aprovado. Os ${missaoTerritorialMap["rec-mapeamento-suporte"]?.pontuacao ?? ""} pontos foram registrados.` : "Ajustes solicitados.");
      setSelecionado(null);
      setComentario("");
      await lista.refetch();
      onReviewed?.();
    } catch (erro) {
      setAviso(erro instanceof Error ? erro.message : "Não foi possível registrar a decisão.");
    } finally { setOcupado(false); }
  }
  return <section className="space-y-4">
    <h3 className="font-brand-condensed text-xl font-semibold">Mapeamento de suporte</h3>
    {aviso ? <p role="status">{aviso}</p> : null}
    {lista.isLoading ? <p role="status">Carregando fila de suporte…</p> : null}
    {lista.isError ? <div role="alert" className="space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"><p>Não foi possível carregar a fila de Suporte. Verifique a leitura autorizada da sessão e tente novamente.</p><Button type="button" variant="outline" onClick={() => void lista.refetch()}>Tentar novamente</Button></div> : null}
    {lista.data?.length === 0 ? <p>Nenhum Mapeamento de suporte aguardando análise. Os registros aparecem aqui quando o Conector envia o formulário.</p> : null}
    {lista.data?.filter((item) => !registroId || item.id === registroId).map((item) => <article className="panel space-y-3 rounded-lg p-4" key={item.id}>
      <h4 className="font-semibold">{tiposSuporte.find(({ id }) => id === item.tipo)?.rotulo} · {item.municipio}</h4>
      <Button type="button" variant="outline" disabled={ocupado} onClick={() => {
        setSelecionado(item); setComentario(""); setAviso("");
      }}>Abrir para revisão</Button>
      {selecionado?.id === item.id ? <>
        {detalhe.isLoading ? <p role="status">Carregando respostas…</p> : null}
        {detalhe.isError ? <p role="alert">Não foi possível abrir as respostas.</p> : null}
        {detalhe.data ? <>
          <DetalhesSuporte registro={selecionado} detalhe={detalhe.data} />
          <label className="block space-y-1 text-sm">Comentário da revisão
            <textarea className="block w-full rounded-md border border-border bg-background p-2"
              maxLength={2000} disabled={ocupado} value={comentario} onChange={(e) => setComentario(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={ocupado} onClick={() => setConfirmacao(true)}>Aprovar suporte</Button>
            <Button type="button" variant="outline" disabled={ocupado} onClick={() => setConfirmacao(false)}>Solicitar ajustes</Button>
          </div>
        </> : null}
      </> : null}
    </article>)}
    <AlertDialog open={confirmacao !== null} onOpenChange={(open) => { if (!open && !ocupado) setConfirmacao(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirmacao ? "Confirmar aprovação" : "Confirmar solicitação de ajustes"}</AlertDialogTitle><AlertDialogDescription>{confirmacao ? `A aprovação concede ${missaoTerritorialMap["rec-mapeamento-suporte"]?.pontuacao ?? ""} pontos por registro. Confirmar?` : "A justificativa informada será enviada ao Conector. Confirmar solicitação de ajustes?"}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Voltar</AlertDialogCancel><AlertDialogAction disabled={ocupado} onClick={(event) => { event.preventDefault(); if (confirmacao !== null) void decidir(confirmacao).then(() => { if (confirmacao || comentario.trim()) setConfirmacao(null); }); }}>{ocupado ? "Salvando…" : "Confirmar"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
