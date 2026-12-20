/**
 * Mensagem segura para a pessoa usuária ao salvar/enviar uma entrevista do OUVIR.
 * Mensagens de regra de negócio (em português, vindas do servidor ou do banco)
 * continuam visíveis; detalhes técnicos (validação Zod em JSON, códigos do
 * PostgREST/Postgres, falhas de rede, diagnósticos internos) viram a mensagem
 * padrão. O detalhe técnico vai só para o console em desenvolvimento, sem
 * valores preenchidos, apenas código, caminho e tipos.
 */
const padroesTecnicos = [
  /^\s*[[{]/,
  /invalid_type|ZodError|Expected \w+, received \w+/i,
  /^\[OUVIR:/,
  /\bPGRST\d+\b/,
  /violates|duplicate key|permission denied|row-level security|JWT|syntax error|does not exist|null value in column/i,
  /Failed to fetch|NetworkError|Load failed|fetch failed/i,
];

export const mensagensErroOuvir = {
  rascunho: "Não foi possível salvar o rascunho. Tente novamente.",
  envio: "Não foi possível enviar a entrevista. Tente novamente.",
} as const;

export function mensagemTecnica(mensagem: string) {
  return padroesTecnicos.some((padrao) => padrao.test(mensagem));
}

function resumoSeguro(erro: unknown) {
  const mensagem = erro instanceof Error ? erro.message : "";
  try {
    const conteudo: unknown = JSON.parse(mensagem);
    if (Array.isArray(conteudo)) {
      return conteudo.map((item) => {
        const issue = (item ?? {}) as Record<string, unknown>;
        return {
          codigo: typeof issue["code"] === "string" ? issue["code"] : null,
          caminho: Array.isArray(issue["path"]) ? issue["path"].map(String).join(".") : null,
          esperado: typeof issue["expected"] === "string" ? issue["expected"] : null,
          recebido: typeof issue["received"] === "string" ? issue["received"] : null,
        };
      });
    }
  } catch {
    // Não é JSON: registra só o tipo do erro.
  }
  return { tipo: erro instanceof Error ? erro.name : typeof erro };
}

export function mensagemErroOuvir(erro: unknown, padrao: string): string {
  const mensagem = erro instanceof Error ? erro.message.trim() : "";
  if (mensagem && !mensagemTecnica(mensagem)) return mensagem;
  if (import.meta.env.DEV) console.warn("[OUVIR] Falha técnica ao salvar a entrevista", resumoSeguro(erro));
  return padrao;
}
