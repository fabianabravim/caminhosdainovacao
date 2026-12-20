import { z } from "zod";

/**
 * Validação da entrada de `salvarRascunhoOuvir`, separada das server functions
 * para poder ser testada sem o servidor.
 *
 * - Campos de identificação são texto (até 4000 caracteres).
 * - `participantes_ids`: UUIDs dos OUTROS Conectores (única entrada aceita pelo gatilho).
 * - `participantes`: snapshot gravado pelo banco (array de {id, nome, nucleo}, autor
 *   primeiro). Um cliente desatualizado pode reenviá-lo ao reabrir um rascunho; ele é
 *   aceito aqui e descartado depois por `identificacaoRecebidaOuvir`, nunca regravado.
 *   Uma string legada com esse nome também é tolerada.
 */
const participanteSnapshotSchema = z.object({ id: z.string(), nome: z.string(), nucleo: z.string() }).passthrough();
const participantesSnapshotSchema = z.union([z.string().max(4000), z.array(participanteSnapshotSchema).max(10)]);

export const identificacaoEntradaOuvirSchema = z.record(z.any()).superRefine((identificacao, contexto) => {
  for (const [campo, valor] of Object.entries(identificacao)) {
    if (campo === "participantes_ids") {
      if (!Array.isArray(valor) || valor.some((id) => typeof id !== "string")) {
        contexto.addIssue({ code: z.ZodIssueCode.custom, path: [campo], message: "Um dos Conectores selecionados não está ativo e autorizado." });
      }
    } else if (campo === "participantes") {
      if (!participantesSnapshotSchema.safeParse(valor).success) {
        contexto.addIssue({ code: z.ZodIssueCode.custom, path: [campo], message: "Os dados de identificação da entrevista são inválidos." });
      }
    } else if (typeof valor !== "string" || valor.length > 4000) {
      contexto.addIssue({ code: z.ZodIssueCode.custom, path: [campo], message: "Os dados de identificação da entrevista são inválidos." });
    }
  }
});

export const instrumentoOuvirSchema = z.enum(["gestores_publicos", "setor_produtivo", "instituicoes_pesquisa_inovacao", "inovadores"]);

export const rascunhoOuvirEntradaSchema = z.object({
  entrevistaId: z.string().uuid().nullable(),
  instrumento: instrumentoOuvirSchema,
  nucleoId: z.string().max(60).nullable(),
  identificacao: identificacaoEntradaOuvirSchema,
  respostas: z.record(z.string().max(12000)),
  cadernoCampo: z.string().max(20000),
  versaoInstrumento: z.string().min(1).max(20),
});
