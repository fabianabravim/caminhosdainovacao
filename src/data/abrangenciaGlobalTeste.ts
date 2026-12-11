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

export function nucleoPermitidoNoMapeamento(dados: {
  global: boolean;
  nucleoDoPerfil: string | null;
  nucleoSelecionado: string;
  nucleosDisponiveis: readonly string[];
}) {
  if (dados.global) return dados.nucleosDisponiveis.includes(dados.nucleoSelecionado);
  return Boolean(dados.nucleoDoPerfil) && dados.nucleoSelecionado === dados.nucleoDoPerfil;
}
