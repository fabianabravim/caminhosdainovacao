import { describe, expect, it } from "vitest";
import { buscarConectores, erroParticipantes, nomeConector } from "@/lib/participantesAtividade";

const ana = { id: "a", nome: "Ana Martins", nucleo: "Serra" };
const bruno = { id: "b", nome: "Bruno Almeida", nucleo: "Núcleo Caparaó" };
const celia = { id: "c", nome: "Célia Dias", nucleo: "Central Serrana" };

describe("participantes das atividades", () => {
  it("formata nome completo e Núcleo sem repetir o prefixo", () => {
    expect(nomeConector(ana)).toBe("Ana Martins — Núcleo Serra");
    expect(nomeConector(bruno)).toBe("Bruno Almeida — Núcleo Caparaó");
  });
  it("ordena por nome, exclui o responsável e pesquisa nome ou Núcleo sem acentos", () => {
    const opcoes = [celia, ana, bruno];
    expect(buscarConectores(opcoes, "a", "")).toEqual([bruno, celia]);
    expect(buscarConectores(opcoes, "a", "caparao")).toEqual([bruno]);
    expect(buscarConectores(opcoes, "a", "CELIA")).toEqual([celia]);
  });
  it("exige a forma e exige um segundo Conector apenas em dupla", () => {
    expect(erroParticipantes({ forma: "", participanteId: "" })).toMatch(/forma/);
    expect(erroParticipantes({ forma: "dupla", participanteId: "" })).toMatch(/segundo Conector/);
    expect(erroParticipantes({ forma: "dupla", participanteId: "b" })).toBeUndefined();
    expect(erroParticipantes({ forma: "individual", participanteId: "" })).toBeUndefined();
  });
});
