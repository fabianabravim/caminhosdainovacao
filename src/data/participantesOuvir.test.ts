import { describe, expect, it } from "vitest";
import {
  idsParticipantesOuvir,
  identificacaoParaSalvarOuvir,
  listaParticipantesOuvir,
  normalizarIdentificacaoOuvir,
  validarDisponibilidadeResponsaveisOuvir,
  validarResponsaveisOuvir,
} from "@/data/participantesOuvir";

const autor = "10000000-0000-4000-8000-000000000001";
const outros = [2, 3, 4, 5].map((n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`);

describe("participantes das entrevistas OUVIR", () => {
  it("valida seleção Individual sem outros Conectores e exige forma escolhida", () => {
    expect(validarResponsaveisOuvir({})).toBe("Selecione a forma de realização da entrevista: Individual ou Com outros Conectores.");
    expect(validarResponsaveisOuvir({ forma_realizacao: "individual" })).toBeUndefined();
    expect(validarResponsaveisOuvir({ forma_realizacao: "individual" }, autor, [outros[0]!])).toBe("Selecione a forma de realização da entrevista: Individual ou Com outros Conectores.");
  });

  it("exige no mínimo um e limita a quatro Conectores adicionais", () => {
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla" }, autor, [])).toBe("Adicione ao menos um outro Conector à entrevista.");
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla" }, autor, outros)).toBeUndefined();
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla" }, autor, [...outros, "extra"])).toBe("Uma entrevista pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.");
  });

  it("rejeita repetidos e o próprio autor na lista", () => {
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla" }, autor, [outros[0]!, outros[0]!])).toBe("Selecione cada Conector uma única vez.");
    expect(validarResponsaveisOuvir({ forma_realizacao: "dupla" }, autor, [autor])).toBe("Quem cadastra a entrevista já participa dela. Selecione apenas os outros Conectores.");
  });

  it("aceita apenas Conectores ativos e autorizados para novas seleções", () => {
    const dados = { forma_realizacao: "dupla" };
    expect(validarDisponibilidadeResponsaveisOuvir(dados, new Set([outros[0]!]), autor, [outros[0]!])).toBeUndefined();
    expect(validarDisponibilidadeResponsaveisOuvir(dados, new Set(), autor, [outros[0]!])).toBe("Um dos Conectores selecionados não está ativo e autorizado.");
  });

  it("retoma o formato novo e o formato legado sem duplicar o autor", () => {
    const novo = { participantes: [{ id: autor, nome: "Autora", nucleo: "Serra" }, { id: outros[0], nome: "Outra", nucleo: "Vitória" }] };
    expect(idsParticipantesOuvir(novo, autor)).toEqual([outros[0]]);
    expect(listaParticipantesOuvir(novo, autor).map(({ id }) => id)).toEqual([autor, outros[0]]);
    expect(idsParticipantesOuvir({ responsavel_1_id: autor, responsavel_2_id: outros[0] }, autor)).toEqual([outros[0]]);
  });

  it("novos payloads enviam somente participantes_ids e não reenviam snapshots/responsáveis", () => {
    const identificacao = { forma_realizacao: "dupla", responsavel_1_id: autor, participantes: [{ id: autor }], municipio: "Serra" };
    expect(identificacaoParaSalvarOuvir(identificacao, [outros[0]!])).toEqual({ forma_realizacao: "dupla", municipio: "Serra", participantes_ids: [outros[0]!] });
    expect(identificacaoParaSalvarOuvir({ forma_realizacao: "individual", municipio: "Serra" }, [])).toEqual({ forma_realizacao: "individual", municipio: "Serra" });
    expect(normalizarIdentificacaoOuvir({ forma_realizacao: "dupla", participantes: [] })).toEqual({ forma_realizacao: "dupla" });
  });
});
