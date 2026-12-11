type ErroConsulta = {
  code?: unknown;
  message?: unknown;
};

export function diagnosticoSeguroConsultaConectores(erro: unknown) {
  const detalhes = typeof erro === "object" && erro !== null ? erro as ErroConsulta : {};
  const codigo = typeof detalhes.code === "string" && /^[A-Z0-9]{3,12}$/.test(detalhes.code)
    ? detalhes.code
    : null;
  const mensagemOriginal = typeof detalhes.message === "string" ? detalhes.message : "Erro sem mensagem fornecida.";
  const mensagem = mensagemOriginal
    .replace(/\bBearer\s+\S+/gi, "Bearer [redigido]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[token redigido]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[e-mail redigido]")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "[id redigido]")
    .replace(/https?:\/\/[^\s"']+/gi, "[url redigida]")
    .replace(/[\r\n\t]/g, " ")
    .slice(0, 400);

  return { codigo, mensagem };
}
