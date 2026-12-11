import { describe, expect, it } from "vitest";
import {
  alterarFormaRealizacaoOuvir,
  validarDisponibilidadeResponsaveisOuvir,
  responsaveisOuvirKeys,
  rotuloConectorOuvir,
  validarResponsaveisOuvir,
} from "@/data/participantesOuvir";

describe("responsáveis das entrevistas OUVIR", () => {
  it("aceita a forma individual sem seleções manuais", () => {
    expect(validarResponsaveisOuvir({ forma_realizacao: "individual" })).toBeUndefined();
  });

  it("exige dois conectores diferentes para a forma em dupla", () => {
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla" })).toMatch(/dois Conectores/);
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla", responsavel_1_id: "a", responsavel_2_id: "a" })).toMatch(/diferentes/);
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla", responsavel_1_id: "a", responsavel_2_id: "b" })).toBeUndefined();
  });

  it("permite responsáveis de Núcleos diferentes e apresenta nome com território", () => {
    const identificacao = { forma_realizacao: "dupla", responsavel_1_id: "a", responsavel_2_id: "b" };
    expect(validarResponsaveisOuvir(identificacao)).toBeUndefined();
    expect(rotuloConectorOuvir({ nome: "Maria Silva", nucleo: "Serra" })).toBe("Maria Silva — Núcleo Serra");
  });

  it("restringe novas seleções ao diretório ativo autorizado e preserva o snapshot de rascunho histórico", () => {
    const selecao = { forma_realizacao: "dupla", responsavel_1_id: "antigo", responsavel_2_id: "ativo" };
    const idsAtivos = new Set(["ativo", "outro"]);
    expect(validarDisponibilidadeResponsaveisOuvir(selecao, idsAtivos)).toMatch(/ativos e autorizados/);
    expect(validarDisponibilidadeResponsaveisOuvir(selecao, idsAtivos, {
      ...selecao,
      responsavel_1_nome: "Maria Silva",
      responsavel_1_nucleo: "Serra",
      responsavel_2_nome: "João Santos",
      responsavel_2_nucleo: "Vitória",
    })).toBeUndefined();
  });

  it("limpa seleções da dupla ao retornar para Individual", () => {
    const atual = alterarFormaRealizacaoOuvir({
      forma_realizacao: "dupla",
      responsavel_1_id: "a",
      responsavel_1_nome: "Maria Silva",
      responsavel_1_nucleo: "Serra",
      responsavel_2_id: "b",
      responsavel_2_nome: "João Santos",
      responsavel_2_nucleo: "Vitória",
    }, "individual");
    expect(atual["forma_realizacao"]).toBe("individual");
    for (const chave of responsaveisOuvirKeys) {
      expect(atual[chave.id]).toBe("");
      expect(atual[chave.nome]).toBe("");
      expect(atual[chave.nucleo]).toBe("");
    }
  });
});
