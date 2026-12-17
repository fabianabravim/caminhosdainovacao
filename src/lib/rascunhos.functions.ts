import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Client = SupabaseClient;
type ArquivoPendente = { job_id?: string; bucket_id: string; object_path: string };

async function removerArquivosPendentes(client: Client, jobs: string[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let completo = true;
  for (const jobId of jobs) {
    const { data, error } = await client.rpc(
      "listar_arquivos_cancelamento_rascunho" as never,
      { p_job_id: jobId } as never,
    );
    if (error) { completo = false; continue; }
    const arquivos = (data ?? []) as ArquivoPendente[];
    for (const arquivo of arquivos) {
      if (!["evidencias-fotograficas", "ouvir-documentos"].includes(arquivo.bucket_id)) {
        completo = false;
        continue;
      }
      const { error: erroRemocao } = await supabaseAdmin.storage
        .from(arquivo.bucket_id)
        .remove([arquivo.object_path]);
      const ausente = erroRemocao && (
        String(erroRemocao.statusCode) === "404" || /not found/i.test(erroRemocao.message)
      );
      if (erroRemocao && !ausente) { completo = false; continue; }
      const { error: erroConfirmacao } = await supabaseAdmin.rpc(
        "confirmar_remocao_arquivo_cancelamento_rascunho" as never,
        { p_job_id: jobId, p_bucket_id: arquivo.bucket_id, p_object_path: arquivo.object_path } as never,
      );
      if (erroConfirmacao) completo = false;
    }
  }
  return completo;
}

export const cancelarRascunhoFormulario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({
    tipo: z.enum(["atividade", "ambiente", "suporte"]),
    registroId: z.string().uuid(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const client = context.supabase as Client;
    const { data: jobId, error } = await client.rpc(
      "cancelar_rascunho_formulario" as never,
      { p_tipo: data.tipo, p_registro_id: data.registroId } as never,
    );
    if (error || typeof jobId !== "string") {
      throw new Error(error?.message ?? "O banco não confirmou o cancelamento do rascunho.");
    }
    const limpezaCompleta = await removerArquivosPendentes(client, [jobId]);
    return { cancelado: true, limpezaCompleta };
  });

export const limparRascunhosComArquivosPendentes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const client = context.supabase as Client;
    const { data, error } = await client.rpc(
      "listar_cancelamentos_arquivos_rascunho_pendentes" as never,
    );
    if (error) throw new Error("Não foi possível consultar a limpeza pendente dos arquivos dos rascunhos.");
    const jobs = z.array(z.object({ job_id: z.string().uuid() })).parse(data).map(({ job_id }) => job_id);
    return { limpezaCompleta: await removerArquivosPendentes(client, jobs) };
  });
