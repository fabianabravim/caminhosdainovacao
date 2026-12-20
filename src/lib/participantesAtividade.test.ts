import { describe, expect, it } from "vitest";
import { erroParticipantes, idsDaSelecao, idsParticipantesAtividade, listarConectoresParticipantes, lerParticipantes, selecaoParticipantesDeRegistro } from "@/lib/participantesAtividade";

const autor = { id: "autor", nome: "Ana", nucleo: "Serra" };
const outros = [
  { id: "d", nome: "Davi", nucleo: "Vitória" },
  { id: "b", nome: "Bruna", nucleo: "Serra" },
  { id: "c", nome: "Caio", nucleo: "Vila Velha" },
  { id: "e", nome: "Eva", nucleo: "Linhares" },
];

describe("participantes das atividades", () => {
  it("ordena o diretório por nome e exclui o autor", () => {
    expect(listarConectoresParticipantes([autor, ...outros], autor.id).map(({ id }) => id)).toEqual(["b", "c", "d", "e"]);
  });

  it("valida 1 a 4 participantes adicionais, únicos e diferentes do autor", () => {
    expect(erroParticipantes({ forma: "dupla", participantesIds: ["b"] }, autor.id)).toBeUndefined();
    expect(erroParticipantes({ forma: "dupla", participantesIds: [] }, autor.id)).toContain("Adicione ao menos um outro Conector");
    expect(erroParticipantes({ forma: "dupla", participantesIds: ["a", "b", "c", "d", "e"] }, autor.id)).toContain("no máximo 5");
    expect(erroParticipantes({ forma: "dupla", participantesIds: ["b", "b"] }, autor.id)).toContain("uma única vez");
    expect(erroParticipantes({ forma: "dupla", participantesIds: [autor.id] }, autor.id)).toContain("já participa");
    expect(erroParticipantes({ forma: "individual", participantesIds: ["b"] }, autor.id)).toContain("individuais");
  });

  it("lê snapshot novo com autor primeiro e compatibilidade com o snapshot anterior", () => {
    const atual = { participantes: [autor, outros[0], outros[1]], responsavel: autor, participante: outros[0] };
    expect(lerParticipantes(atual)?.participantes.map(({ id }) => id)).toEqual(["autor", "d", "b"]);
    expect(idsParticipantesAtividade(atual, null, ["b"], autor.id)).toEqual(["d", "b"]);
    const legado = { responsavel: autor, participante: outros[0] };
    expect(idsDaSelecao(selecaoParticipantesDeRegistro("dupla", legado, "d", [], autor.id))).toEqual(["d"]);
  });
});
