import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Fluxo preservado, mas desativado até a migration de cancelamento ser aplicada.
 * Este módulo fica isolado da superfície ativa para evitar chamadas a RPCs ausentes.
 */
export const cancelarRascunhoOuvir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ entrevistaId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const client = context.supabase;
    const cancelarNoBanco = () => client.rpc(
      "cancelar_rascunho_entrevista_ouvir" as never,
      { p_entrevista_id: data.entrevistaId } as never,
    );
    let resultadoCancelamento = await cancelarNoBanco();
    if (resultadoCancelamento.error) resultadoCancelamento = await cancelarNoBanco();
    const { data: caminhoTermo, error } = resultadoCancelamento;
    if (error) throw new Error(error.message || "Não foi possível cancelar o rascunho.");

    if (typeof caminhoTermo !== "string" || !caminhoTermo) {
      return { ok: true, anexoRemovido: true, limpezaConfirmada: true };
    }

    const { error: erroStorage } = await client.storage.from("ouvir-documentos").remove([caminhoTermo]);
    const arquivoJaAusente = erroStorage && (
      String(erroStorage.statusCode) === "404"
      || erroStorage.message.toLowerCase().includes("not found")
    );
    if (erroStorage && !arquivoJaAusente) {
      return { ok: true, anexoRemovido: false, limpezaConfirmada: false };
    }

    const { error: erroConfirmacao } = await client.rpc(
      "confirmar_remocao_termo_cancelado_ouvir" as never,
      { p_entrevista_id: data.entrevistaId } as never,
    );
    if (!erroConfirmacao) return { ok: true, anexoRemovido: true, limpezaConfirmada: true };

    const { data: caminhoRetentativa, error: erroRetentativa } = await cancelarNoBanco();
    const limpezaJaConfirmada = !erroRetentativa && (typeof caminhoRetentativa !== "string" || !caminhoRetentativa);
    return { ok: true, anexoRemovido: true, limpezaConfirmada: limpezaJaConfirmada };
  });

export const listarLimpezasPendentesOuvir = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("listar_termos_cancelados_pendentes_ouvir" as never);
    if (error) throw new Error("Não foi possível consultar a limpeza pendente dos termos OUVIR.");
    return z.array(z.object({ entrevista_id: z.string().uuid() })).parse(data);
  });
