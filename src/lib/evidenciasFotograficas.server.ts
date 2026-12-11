import jpeg from "jpeg-js";
import { MAX_BYTES_FOTO, MAX_DIMENSAO_FOTO } from "./evidenciasFotograficas";

export function erroReservaFoto(erro: { code?: string; message?: string } | null) {
  if (erro?.code === "PGRST202" || erro?.code === "42883" || erro?.code === "42P01") {
    return { status: 503, mensagem: "O envio de fotos ainda não está disponível neste ambiente. Seus dados foram mantidos. Tente novamente mais tarde." };
  }
  if (erro?.code === "PT429" || erro?.message === "Limite temporário de uploads atingido.") {
    return { status: 429, mensagem: "Você atingiu o limite temporário de envio de fotos. Aguarde antes de tentar novamente." };
  }
  if (erro?.code === "PT403" || erro?.message === "Perfil sem permissão para enviar evidências.") {
    return { status: 403, mensagem: "Somente Conectores ativos com Núcleo Territorial vinculado podem enviar fotos." };
  }
  if (erro?.code === "PT409") {
    return { status: 409, mensagem: "A foto não corresponde à tentativa anterior. Substitua a imagem para enviá-la novamente." };
  }
  if (erro?.code === "PT410") {
    return { status: 410, mensagem: "O prazo da tentativa anterior expirou. Use Substituir para selecionar a foto novamente." };
  }
  return { status: 502, mensagem: "Não foi possível preparar o envio da foto. Tente novamente." };
}

export function registrarFalhaFoto(etapa: string, codigo: string | number | undefined) {
  // Os logs nunca incluem identificadores, tokens, fotos, fontes ou respostas.
  const seguro = typeof codigo === "number" || (typeof codigo === "string" && /^[a-z0-9_]{1,30}$/i.test(codigo));
  console.warn("[evidencias-fotograficas]", { etapa, codigo: seguro ? codigo : "indisponivel" });
}

export function validarFotoProcessada(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_BYTES_FOTO || bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
      bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
    throw new Error("Envie uma imagem JPEG válida de até 2 MB.");
  }
  const imagem = jpeg.decode(bytes, {
    useTArray: true, tolerantDecoding: false, maxResolutionInMP: 4.2, maxMemoryUsageInMB: 48,
  });
  if (!imagem.width || !imagem.height || Math.max(imagem.width, imagem.height) > MAX_DIMENSAO_FOTO) {
    throw new Error("A imagem deve ter no máximo 2.048 pixels em cada lado.");
  }
  // Reencodifica somente os pixels decodificados, sem EXIF, comentários ou bytes extra.
  for (const qualidade of [88, 81, 72, 61]) {
    const saida = jpeg.encode({ data: imagem.data, width: imagem.width, height: imagem.height }, qualidade);
    if (saida.data.byteLength <= MAX_BYTES_FOTO) return Uint8Array.from(saida.data);
  }
  throw new Error("A imagem validada excede 2 MB.");
}

export async function lerFotoLimitada(stream: ReadableStream<Uint8Array> | null) {
  if (!stream) throw new Error("Selecione uma imagem.");
  const leitor = stream.getReader();
  const buffer = new Uint8Array(MAX_BYTES_FOTO);
  let tamanho = 0;
  try {
    for (;;) {
      const { value, done } = await leitor.read();
      if (done) return buffer.subarray(0, tamanho);
      if (tamanho + value.byteLength > MAX_BYTES_FOTO) {
        await leitor.cancel();
        throw new Error("A imagem excede 2 MB.");
      }
      buffer.set(value, tamanho);
      tamanho += value.byteLength;
    }
  } finally {
    leitor.releaseLock();
  }
}
