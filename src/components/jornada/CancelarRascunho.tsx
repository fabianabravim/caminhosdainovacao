import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cancelarRascunhoFormulario } from "@/lib/rascunhos.functions";

export function CancelarRascunho({
  tipo, registroId, aoConcluir, disabled = false,
}: {
  tipo: "atividade" | "ambiente" | "suporte";
  registroId: string;
  aoConcluir: (limpezaCompleta: boolean) => void;
  disabled?: boolean;
}) {
  const cancelar = useServerFn(cancelarRascunhoFormulario);
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar() {
    if (ocupado) return;
    setOcupado(true);
    setErro(null);
    try {
      const resultado = await cancelar({ data: { tipo, registroId } });
      setAberto(false);
      aoConcluir(resultado.limpezaCompleta);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível cancelar o rascunho.");
    } finally {
      setOcupado(false);
    }
  }

  return <>
    <Button type="button" variant="outline" disabled={disabled || ocupado}
      className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
      onClick={() => { setErro(null); setAberto(true); }}>
      Cancelar rascunho
    </Button>
    <AlertDialog open={aberto} onOpenChange={(next) => { if (!ocupado) setAberto(next); }}>
      <AlertDialogContent>
        <AlertDialogTitle>Cancelar rascunho</AlertDialogTitle>
        <AlertDialogDescription>
          Tem certeza de que deseja cancelar este formulário? Essa ação excluirá o rascunho, as respostas e os arquivos associados. Não será possível recuperá-lo.
        </AlertDialogDescription>
        {erro ? <p role="alert" className="text-sm text-destructive">{erro}</p> : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel disabled={ocupado}>Voltar</AlertDialogCancel>
          <AlertDialogAction disabled={ocupado} onClick={(event) => { event.preventDefault(); void confirmar(); }}>
            {ocupado ? "Cancelando…" : "Confirmar cancelamento"}
          </AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
