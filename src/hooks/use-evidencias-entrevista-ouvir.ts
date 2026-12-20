import { useCallback, useEffect, useState } from "react";
import {
  listarEvidenciasEntrevistaOuvir,
  vincularEvidenciasEntrevistaOuvir,
  type EvidenciaEntrevistaOuvir,
} from "@/lib/ouvir.functions";
import { useEvidenciasFotograficas } from "@/hooks/use-evidencias-fotograficas";

export function useEvidenciasEntrevistaOuvir(entrevistaId: string | undefined) {
  const fotos = useEvidenciasFotograficas();
  const [evidencias, setEvidencias] = useState<EvidenciaEntrevistaOuvir[]>([]);
  const [carregando, setCarregando] = useState(Boolean(entrevistaId));
  const [erro, setErro] = useState(false);

  const carregar = useCallback(async () => {
    if (!entrevistaId) {
      setEvidencias([]);
      setCarregando(false);
      setErro(false);
      return [];
    }
    setCarregando(true);
    setErro(false);
    try {
      const resultado = await listarEvidenciasEntrevistaOuvir({ data: { entrevistaId } });
      setEvidencias(resultado);
      return resultado;
    } catch {
      setEvidencias([]);
      setErro(true);
      return null;
    } finally {
      setCarregando(false);
    }
  }, [entrevistaId]);

  useEffect(() => { void carregar(); }, [carregar]);

  useEffect(() => {
    if (!entrevistaId || carregando || erro) return;
    fotos.restaurarLista(evidencias);
  }, [entrevistaId, carregando, erro, evidencias, fotos.restaurarLista]);

  const [vinculadas, setVinculadas] = useState(false);
  useEffect(() => { setVinculadas(evidencias.length > 0); }, [entrevistaId, evidencias]);

  const salvarVinculos = useCallback(async (id: string) => {
    if (entrevistaId && carregando) throw new Error("Aguarde o carregamento das evidências da entrevista.");
    if (entrevistaId && erro) throw new Error("Não foi possível carregar as evidências da entrevista. Tente novamente antes de salvar.");
    const ids = await fotos.enviar();
    if (ids.length || vinculadas) {
      await vincularEvidenciasEntrevistaOuvir({ data: { entrevistaId: id, evidencias: ids } });
      setVinculadas(ids.length > 0);
    }
    return ids;
  }, [entrevistaId, carregando, erro, fotos.enviar, vinculadas]);

  return { evidencias, carregando, erro, recarregar: carregar, fotos, salvarVinculos };
}
