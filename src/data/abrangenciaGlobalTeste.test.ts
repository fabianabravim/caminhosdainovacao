import { describe, expect, it } from "vitest";
import { nucleoPermitidoNoMapeamento, podeUsarAbrangenciaGlobalTeste } from "./abrangenciaGlobalTeste";

const base = {
  papelSessao: "CONECTOR",
  perfilAtivo: true,
  autorizacaoEncontrada: true,
  papelAutorizado: "CONECTOR",
  autorizacaoAtiva: true,
  abrangenciaGlobalTeste: true,
};

describe("abrangência global do Conector de teste", () => {
  it("autoriza a conta explicitamente marcada mesmo sem nucleo_id no perfil", () => {
    expect(podeUsarAbrangenciaGlobalTeste(base)).toBe(true);
  });

  it.each([
    { papelSessao: "ADMINISTRADOR" },
    { perfilAtivo: false },
    { autorizacaoEncontrada: false },
    { papelAutorizado: "ADMINISTRADOR" },
    { autorizacaoAtiva: false },
    { abrangenciaGlobalTeste: false },
  ])("nega escopo se a condição de autorização $ %# não for satisfeita", (alteracao) => {
    expect(podeUsarAbrangenciaGlobalTeste({ ...base, ...alteracao })).toBe(false);
  });

  it("limita Conector real ao próprio Núcleo", () => {
    expect(nucleoPermitidoNoMapeamento({ global: false, nucleoDoPerfil: "serra", nucleoSelecionado: "serra", nucleosDisponiveis: ["serra", "colatina"] })).toBe(true);
    expect(nucleoPermitidoNoMapeamento({ global: false, nucleoDoPerfil: "serra", nucleoSelecionado: "colatina", nucleosDisponiveis: ["serra", "colatina"] })).toBe(false);
  });

  it("permite ao Conector global escolher núcleos disponíveis e rejeita IDs fora da lista", () => {
    const nucleos = ["serra", "colatina"];
    expect(nucleoPermitidoNoMapeamento({ global: true, nucleoDoPerfil: null, nucleoSelecionado: "serra", nucleosDisponiveis: nucleos })).toBe(true);
    expect(nucleoPermitidoNoMapeamento({ global: true, nucleoDoPerfil: null, nucleoSelecionado: "colatina", nucleosDisponiveis: nucleos })).toBe(true);
    expect(nucleoPermitidoNoMapeamento({ global: true, nucleoDoPerfil: null, nucleoSelecionado: "outro", nucleosDisponiveis: nucleos })).toBe(false);
  });
});
