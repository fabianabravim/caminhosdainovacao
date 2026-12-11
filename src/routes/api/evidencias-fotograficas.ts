import { createFileRoute } from "@tanstack/react-router";
import { BUCKET_EVIDENCIAS, MAX_BYTES_FOTO, MAX_FONTE_FOTO } from "@/lib/evidenciasFotograficas";
import { erroReservaFoto, lerFotoLimitada, registrarFalhaFoto, validarFotoProcessada } from "@/lib/evidenciasFotograficas.server";

const resposta = (corpo: object, status: number) =>
  Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/evidencias-fotograficas")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = request.headers.get("authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
        if (!token) return resposta({ erro: "Entre novamente para enviar as fotos." }, 401);
        if (request.headers.get("content-type") !== "image/jpeg") {
          return resposta({ erro: "Envie uma foto processada no formato JPEG." }, 415);
        }
        if (Number(request.headers.get("content-length")) > MAX_BYTES_FOTO) {
          return resposta({ erro: "A imagem excede 2 MB." }, 413);
        }
        const chave = request.headers.get("x-chave-foto")?.toLowerCase();
        if (!chave || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(chave)) {
          return resposta({ erro: "Selecione novamente a foto para iniciar o envio." }, 400);
        }
        let fonte: string;
        try {
          fonte = decodeURIComponent(request.headers.get("x-fonte-foto") ?? "").trim();
          if (fonte.length > MAX_FONTE_FOTO) throw Error();
        } catch {
          return resposta({ erro: "Informe uma fonte válida de até 500 caracteres." }, 400);
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: { user }, error: erroSessao } = await supabaseAdmin.auth.getUser(token);
        if (erroSessao || !user) {
          registrarFalhaFoto("sessao", erroSessao?.status);
          if (erroSessao && (!erroSessao.status || erroSessao.status >= 500)) {
            return resposta({ erro: "Não foi possível verificar sua sessão. Tente novamente." }, 502);
          }
          return resposta({ erro: "Sua sessão expirou ou é inválida. Entre novamente para enviar fotos." }, 401);
        }
        let imagem: Uint8Array;
        try {
          imagem = validarFotoProcessada(await lerFotoLimitada(request.body));
        } catch {
          return resposta({ erro: "Não foi possível validar a imagem. Confira o arquivo e o limite de 2 MB." }, 400);
        }
        const { data: id, error: erroReserva } = await supabaseAdmin.rpc("reservar_evidencia_fotografica", {
          p_autor: user.id, p_fonte: fonte, p_id: chave,
        });
        if (erroReserva || !id) {
          registrarFalhaFoto("reserva", erroReserva?.code);
          const erro = erroReservaFoto(erroReserva);
          return resposta({ erro: erro.mensagem }, erro.status);
        }
        const caminho = `${user.id}/${id}.jpg`;
        const bucket = supabaseAdmin.storage.from(BUCKET_EVIDENCIAS);
        const envio = await bucket.upload(caminho, Uint8Array.from(imagem).buffer, {
          contentType: "image/jpeg", upsert: false,
        });
        if (envio.error) {
          const codigo = "statusCode" in envio.error ? String(envio.error.statusCode) : undefined;
          const { data: anterior, error: erroLeitura } = await bucket.download(caminho);
          if (!anterior || erroLeitura) {
            registrarFalhaFoto("storage", codigo);
            if (codigo === "413" || envio.error.message === "The object exceeded the maximum allowed size") {
              return resposta({ erro: "A foto excede o limite aceito pelo armazenamento. Selecione uma imagem menor." }, 413);
            }
            if (codigo === "404" || /bucket not found/i.test(envio.error.message)) {
              return resposta({ erro: "O armazenamento de fotos ainda não está disponível neste ambiente. Tente novamente mais tarde." }, 503);
            }
            if (codigo === "507" || /quota|storage limit/i.test(envio.error.message)) {
              return resposta({ erro: "O armazenamento de fotos atingiu seu limite. Tente novamente mais tarde." }, 507);
            }
            return resposta({ erro: "Não foi possível armazenar a foto. Tente novamente." }, 502);
          }
          const gravada = new Uint8Array(await anterior.arrayBuffer());
          if (gravada.length !== imagem.length || !imagem.every((byte, indice) => byte === gravada[indice])) {
            registrarFalhaFoto("conflito", codigo);
            return resposta({ erro: "A foto não corresponde à tentativa anterior. Substitua a imagem para enviá-la novamente." }, 409);
          }
        }
        const { data: confirmada, error: erroConfirmacao } = await supabaseAdmin.from("evidencias_fotograficas")
          .update({ pronta: true }).eq("id", id).eq("autor_id", user.id).select("id").single();
        if (erroConfirmacao || !confirmada) {
          registrarFalhaFoto("confirmacao", erroConfirmacao?.code);
          return resposta({ erro: "Falha ao confirmar a foto. Tente novamente." }, 502);
        }
        const { data } = await bucket.createSignedUrl(caminho, 300);
        const { data: expiradas } = await supabaseAdmin.rpc("listar_evidencias_fotograficas_expiradas");
        if (expiradas?.length) {
          const limpeza = await bucket.remove(expiradas.map((foto) => foto.caminho));
          if (!limpeza.error) {
            await supabaseAdmin.from("evidencias_fotograficas").delete().in("id", expiradas.map((foto) => foto.id));
          }
        }
        return resposta({ id, caminho, fonte, ...(data ? { url: data.signedUrl } : {}) }, envio.error ? 200 : 201);
      },
    },
  },
});
