export function podeUsarAbrangenciaGlobalTeste(dados: {
  papelSessao: string | undefined;
  perfilAtivo: boolean;
  autorizacaoEncontrada: boolean;
  papelAutorizado: string | undefined;
  autorizacaoAtiva: boolean;
  abrangenciaGlobalTeste: boolean;
}) {
  return dados.papelSessao === "CONECTOR"
    && dados.perfilAtivo
    && dados.autorizacaoEncontrada
    && dados.papelAutorizado === "CONECTOR"
    && dados.autorizacaoAtiva
    && dados.abrangenciaGlobalTeste;
}

/** A global test profile has no real-territory selector; regular connectors stay bound to their own nucleus. */
export function nucleoPermitidoNoMapeamento(dados: {
  global: boolean;
  nucleoDoPerfil: string | null;
  nucleoSelecionado: string;
}) {
  return !dados.global && Boolean(dados.nucleoDoPerfil) && dados.nucleoSelecionado === dados.nucleoDoPerfil;
}
