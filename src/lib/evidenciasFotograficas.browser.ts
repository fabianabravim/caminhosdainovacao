import { supabase } from "@/integrations/supabase/client";
import {
  BUCKET_EVIDENCIAS, MAX_BYTES_FOTO, dimensoesFoto,
  type EvidenciaFotografica, type FotoFormulario,
} from "./evidenciasFotograficas";

export async function comprimirFoto(arquivo: File) {
  const url = URL.createObjectURL(arquivo);
  try {
    const imagem = new Image();
    imagem.src = url;
    await imagem.decode();
    const { largura, altura } = dimensoesFoto(imagem.naturalWidth, imagem.naturalHeight);
    const tela = document.createElement("canvas");
    tela.width = largura;
    tela.height = altura;
    const desenho = tela.getContext("2d", { alpha: false });
    if (!desenho) throw new Error("Não foi possível preparar a foto.");
    desenho.fillStyle = "#fff";
    desenho.fillRect(0, 0, tela.width, tela.height);
    desenho.drawImage(imagem, 0, 0, tela.width, tela.height);
    for (const qualidade of [0.91, 0.85, 0.77, 0.68, 0.57]) {
      const imagemComprimida = await new Promise<Blob | null>((resolve) =>
        tela.toBlob(resolve, "image/jpeg", qualidade),
      );
      if (imagemComprimida && imagemComprimida.size <= MAX_BYTES_FOTO) return imagemComprimida;
    }
    throw new Error("A foto não coube no limite de 2 MB. Selecione outra imagem.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function carregarEvidencias(ids: string[]) {
  if (!ids.length) return [];
  const { data, error } = await supabase.from("evidencias_fotograficas").select("id,caminho,fonte").in("id", ids);
  if (error) throw new Error("Não foi possível consultar as fotos.");
  const fotos = ids.flatMap((id) => data.filter((item) => item.id === id));
  if (fotos.length !== ids.length) throw new Error("Uma ou mais fotos não estão disponíveis.");
  const assinadas = await supabase.storage.from(BUCKET_EVIDENCIAS).createSignedUrls(fotos.map((foto) => foto.caminho), 300);
  if (assinadas.error) throw new Error("Não foi possível abrir as fotos.");
  return fotos.map((foto) => {
    const url = assinadas.data.find((item) => item.path === foto.caminho)?.signedUrl;
    if (!url) throw new Error("Uma ou mais fotos não puderam ser abertas.");
    return { ...foto, url };
  });
}

export type ProgressoFoto = { chave: string; mensagem: string } | null;

export async function enviarFotos(
  fotos: readonly FotoFormulario[],
  aoEnviar: (chave: string, evidencia: EvidenciaFotografica) => void,
  progresso: (valor: ProgressoFoto) => void,
) {
  const pendentes = fotos.filter((foto) => !foto.evidencia);
  const token = pendentes.length ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  if (pendentes.length && !token) throw new Error("Entre novamente para enviar as fotos.");
  const ids: string[] = [];
  try {
    for (const foto of fotos) {
      if (foto.evidencia) {
        ids.push(foto.evidencia.id);
        continue;
      }
      if (!foto.arquivo || !token) throw new Error("Selecione novamente a foto pendente.");
      progresso({ chave: foto.chave, mensagem: "Preparando imagem…" });
      const imagem = await comprimirFoto(foto.arquivo);
      const evidencia = await new Promise<EvidenciaFotografica>((resolve, reject) => {
        const requisicao = new XMLHttpRequest();
        requisicao.open("POST", "/api/evidencias-fotograficas");
        requisicao.responseType = "json";
        requisicao.timeout = 90_000;
        requisicao.setRequestHeader("Authorization", `Bearer ${token}`);
        requisicao.setRequestHeader("Content-Type", "image/jpeg");
        requisicao.setRequestHeader("X-Chave-Foto", foto.chave);
        requisicao.setRequestHeader("X-Fonte-Foto", encodeURIComponent(foto.fonte.trim()));
        requisicao.upload.onprogress = (evento) => {
          const percentual = evento.lengthComputable ? Math.round(evento.loaded / evento.total * 100) : null;
          progresso({ chave: foto.chave, mensagem: percentual === 100 ? "Validando no servidor…" : `Enviando${percentual === null ? "…" : ` ${percentual}%`}` });
        };
        requisicao.onload = () => {
          const resposta = requisicao.response;
          if ((requisicao.status === 200 || requisicao.status === 201) && resposta?.id) resolve(resposta);
          else reject(new Error(resposta?.erro ?? "Não foi possível enviar a foto. Tente novamente."));
        };
        requisicao.onerror = requisicao.ontimeout = () =>
          reject(new Error("A conexão foi interrompida. Tente enviar novamente."));
        requisicao.send(imagem);
      });
      aoEnviar(foto.chave, evidencia);
      ids.push(evidencia.id);
    }
    return ids;
  } finally {
    progresso(null);
  }
}
