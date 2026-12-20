import { describe, expect, it } from "vitest";
import { listarConectoresParticipantes, erroParticipantes, nomeConector } from "@/lib/participantesAtividade";

const ana = { id: "a", nome: "Ana Martins", nucleo: "Serra e Fundão" };
const bruno = { id: "b", nome: "Bruno Almeida", nucleo: "Núcleo Caparaó" };
const celia = { id: "c", nome: "Célia Dias", nucleo: "Central Serrana" };

describe("participantes das atividades", () => {
  it("formata nome completo e Núcleo sem repetir o prefixo", () => {
    expect(nomeConector(ana)).toBe("Ana Martins — Núcleo Serra e Fundão");
    expect(nomeConector(bruno)).toBe("Bruno Almeida — Núcleo Caparaó");
  });
  it("lista em ordem e exclui o responsável da lista", () => {
    const opcoes = [celia, ana, bruno];
    expect(listarConectoresParticipantes(opcoes, "a")).toEqual([bruno, celia]);
  });
  it("exige a forma e exige um segundo Conector apenas em dupla", () => {
    expect(erroParticipantes({ forma: "", participanteId: "" })).toMatch(/forma/);
    expect(erroParticipantes({ forma: "dupla", participanteId: "" })).toBe("Adicione ao menos um outro Conector à atividade.");
    expect(erroParticipantes({ forma: "dupla", participanteId: "b" })).toBeUndefined();
    expect(erroParticipantes({ forma: "individual", participanteId: "" })).toBeUndefined();
  });
});
