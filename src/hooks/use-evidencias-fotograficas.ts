import { useCallback, useState } from "react";
import { carregarEvidencias, enviarFotos, type ProgressoFoto } from "@/lib/evidenciasFotograficas.browser";
import { erroEvidencias, type EvidenciaFotografica, type FotoFormulario } from "@/lib/evidenciasFotograficas";

export function useEvidenciasFotograficas() {
  const [fotos, setFotos] = useState<FotoFormulario[]>([]);
  const [progresso, setProgresso] = useState<ProgressoFoto>(null);
  const [erro, setErro] = useState<string>();

  const alterar = useCallback((proximas: FotoFormulario[]) => {
    setFotos(proximas);
    setErro(undefined);
  }, []);

  const restaurar = useCallback(async (ids: string[]) => {
    const existentes = await carregarEvidencias(ids);
    alterar(existentes.map((evidencia) => ({
      chave: evidencia.id, fonte: evidencia.fonte, evidencia,
    })));
  }, [alterar]);

  const restaurarLista = useCallback((existentes: EvidenciaFotografica[]) => {
    alterar(existentes.map((evidencia) => ({ chave: evidencia.id, fonte: evidencia.fonte, evidencia })));
  }, [alterar]);

  function validar(enviar: boolean, exigirFonte: boolean, exigirFoto = true) {
    const problema = erroEvidencias(fotos, enviar, exigirFonte, exigirFoto);
    setErro(problema);
    return !problema;
  }

  function enviar() {
    return enviarFotos(fotos, (chave, evidencia) => {
      setFotos((atuais) => atuais.map((foto) => foto.chave === chave ? { ...foto, evidencia } : foto));
    }, setProgresso);
  }

  return { fotos, progresso, erro, alterar, restaurar, restaurarLista, validar, enviar };
}
