import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type SuporteRegistro = Tables<"mapeamentos_suportes">;
export const respostasSuporteSchema = z.object({
  identificacao: z.record(z.union([z.array(z.string()), z.array(z.object({ indice: z.number().int(), complemento: z.string() }))])),
  especificas: z.record(z.union([z.array(z.string()), z.array(z.object({ indice: z.number().int(), complemento: z.string() }))])),
  cadernoCampo: z.string().optional(),
});

export async function listarSuportes(userId: string) {
  const { data, error } = await supabase.from("mapeamentos_suportes").select("*")
    .or(`conector_id.eq.${userId},and(conector_participante_id.eq.${userId},status.neq.rascunho),and(participantes_adicionais_ids.cs.{${userId}},status.neq.rascunho)`)
    .order("atualizado_em", { ascending: false });
  if (error) throw Error("Não foi possível consultar os cadastros de suporte neste ambiente.");
  return data;
}

export async function consultarSuporte(registro: SuporteRegistro) {
  const [respostas, revisoes] = await Promise.all([
    supabase.from("respostas_mapeamento_suporte").select("versao_catalogo,respostas")
      .eq("suporte_id", registro.id).eq("versao", registro.versao_atual).single(),
    supabase.from("revisoes_mapeamento_suporte").select("versao,decisao,comentario,criada_em")
      .eq("suporte_id", registro.id).order("versao", { ascending: false }),
  ]);
  if (respostas.error || revisoes.error) throw Error("Não foi possível abrir o cadastro e suas devolutivas.");
  return { respostas: respostasSuporteSchema.parse(respostas.data.respostas), revisoes: revisoes.data, versaoCatalogo: respostas.data.versao_catalogo };
}

export const situacaoSuporte: Record<SuporteRegistro["status"], string> = {
  rascunho: "Rascunho", em_validacao: "Em análise", ajustes_solicitados: "Ajustes solicitados", aprovado: "Aprovado",
};
