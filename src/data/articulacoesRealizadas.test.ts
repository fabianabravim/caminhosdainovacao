import { describe, expect, it } from "vitest";
import { missoesTerritorio, missaoTerritorialMap } from "@/data/missoes.config";
import { missoesDoMovimento, movimentoDaMissao } from "@/data/movimentos";
import { calcularMissoes, somarPontuacao } from "@/data/pontuacao";
import { tipoAtividadeMap } from "@/data/atividades.config";
import { camposArticulacao, categoriasArticulacao, conhecidosParticipantesArticulacao, missaoArticulacoesRealizadasId, montarDadosArticulacao, obterTituloArticulacao, pesquisadoresPreservados, rotulosPesquisadores, selecaoParticipantesArticulacao, titulosArticulacao, validarArticulacao } from "@/data/articulacoesRealizadas";
import { erroParticipantes } from "@/lib/participantesAtividade";
import type { AtividadeRegistrada } from "@/types";

describe("missão Articulações Realizadas", () => {
  it("é uma missão independente de 50 pontos no movimento Articular", () => {
    expect(missaoTerritorialMap[missaoArticulacoesRealizadasId]).toMatchObject({ titulo: "Articulações Realizadas", pontuacao: 50, pontuacaoPorRegistro: true, ativo: true });
    expect(movimentoDaMissao(missaoArticulacoesRealizadasId)).toBe("articular");
    expect(tipoAtividadeMap["articulacoes_realizadas"]?.fontes).toContain("articulacoes_realizadas");
    const missoesDescontinuadas = ["con-articulacao", "con-conexao-atores", "con-outro-nucleo", "tra-mobilizar"];
    expect(missoesTerritorio.filter(({ id }) => missoesDescontinuadas.includes(id)).every(({ ativo }) => !ativo)).toBe(true);
    expect(missoesDoMovimento(missoesTerritorio, "articular").map(({ id }) => id)).toEqual([missaoArticulacoesRealizadasId]);
  });

  it("mantém os identificadores históricos sem contabilizar as metas descontinuadas", () => {
    const ids = ["con-articulacao", "con-conexao-atores", "con-outro-nucleo", "tra-mobilizar"];
    const antigos = ids.map((missaoId) => ({ id: "historico-" + missaoId, missaoId, statusValidacao: "aprovado" as const }));
    const calculadas = calcularMissoes(antigos);

    expect(ids.every((id) => Boolean(missaoTerritorialMap[id]))).toBe(true);
    expect(somarPontuacao(calculadas)).toBe(0);
    expect(calculadas.some(({ id }) => ids.includes(id))).toBe(false);
  });

  it("expõe as cinco categorias e seus campos, incluindo a condição de Expositor", () => {
    expect(categoriasArticulacao).toHaveLength(5);
    expect(Object.keys(camposArticulacao)).toEqual(categoriasArticulacao);
    expect(rotulosPesquisadores).toBe("Quais pesquisadores do projeto participaram da atividade?");
    const evento = camposArticulacao["Participação em feiras e eventos"];
    expect(evento.find(({ id }) => id === "descricao_estande")?.condicao).toEqual({ campo: "tipo_participacao", valor: "Expositor" });
    expect(evento.find(({ id }) => id === "materiais_apresentados")?.condicao?.valor).toBe("Expositor");
    expect(evento.find(({ id }) => id === "publico_estimado")?.condicao?.valor).toBe("Expositor");
  });

  it("does not expose a generic activity type under Outros", () => {
    expect(camposArticulacao.Outros.map(({ id }) => id)).toEqual([
      "data", "municipio", "descricao_detalhada", "assuntos_objetivos",
    ]);
    expect(JSON.stringify(camposArticulacao)).not.toContain("tipo_atividade");
  });

  it("não exige pesquisadores (Individual é permitido) e conta somente registros aprovados", () => {
    for (const categoria of categoriasArticulacao) {
      const titulo = titulosArticulacao[categoria][0] ?? "Título personalizado";
      expect(validarArticulacao(categoria, { titulo_atividade: titulo })).toBeUndefined();
      expect(validarArticulacao(categoria, {
        pesquisadores: "Pesquisadora A",
        titulo_atividade: titulo,
      })).toBeUndefined();
    }
    const progresso = calcularMissoes([
      { id: "art-aprovada", missaoId: missaoArticulacoesRealizadasId, statusValidacao: "aprovado" },
      { id: "art-aprovada", missaoId: missaoArticulacoesRealizadasId, statusValidacao: "aprovado" },
      { id: "art-pendente", missaoId: missaoArticulacoesRealizadasId, statusValidacao: "em_validacao" },
      { id: "art-ajustes", missaoId: missaoArticulacoesRealizadasId, statusValidacao: "ajustes_solicitados" },
    ]);
    expect(somarPontuacao(progresso)).toBe(50);
    expect(progresso.find(({ id }) => id === missaoArticulacoesRealizadasId)?.registrosEmValidacao).toBe(1);
    expect(progresso.find(({ id }) => id === missaoArticulacoesRealizadasId)?.registrosEmAjuste).toBe(1);
    const semAprovacoes = calcularMissoes([
      { id: "art-pendente", missaoId: missaoArticulacoesRealizadasId, statusValidacao: "em_validacao" },
      { id: "art-ajustes", missaoId: missaoArticulacoesRealizadasId, statusValidacao: "ajustes_solicitados" },
    ]);
    expect(somarPontuacao(semAprovacoes)).toBe(0);
  });

  it("exige título compatível e especificação para opções Outro", () => {
    const categoria = categoriasArticulacao[0];
    const tituloOutro = titulosArticulacao[categoria][3]!;
    expect(validarArticulacao(categoria, { pesquisadores: "Pesquisador A", titulo_atividade: "Reunião técnica" })).toContain("válido");
    expect(validarArticulacao(categoria, { pesquisadores: "Pesquisador A", titulo_atividade: tituloOutro })).toContain("Especifique");
    expect(validarArticulacao(categoria, { pesquisadores: "Pesquisador A", titulo_atividade: tituloOutro, titulo_personalizado: "Apoio a oficina" })).toBeUndefined();
    expect(obterTituloArticulacao(categoria, { titulo_atividade: tituloOutro, titulo_personalizado: "Apoio a oficina" })).toBe("Apoio a oficina");
  });
});

describe("participantes de Articulações Realizadas", () => {
  const json = (id: string, nome: string, nucleo = "Serra", tipo = "perfil") => JSON.stringify({ id, nome, nucleo, tipo });
  const registro = (extra: Partial<AtividadeRegistrada>) => ({
    id: "art", tipoId: "articulacoes_realizadas", data: "2026-12-10", municipio: "", local: "", titulo: "", descricao: "",
    atores: "", resultados: "", observacoes: "", localizacao: "", status: "rascunho", criadoEm: "", missoesRelacionadas: [], ...extra,
  }) as AtividadeRegistrada;

  it("prioriza as colunas oficiais ao reabrir o registro", () => {
    const selecao = selecaoParticipantesArticulacao(registro({
      formaRealizacao: "dupla", conectorParticipanteId: "c2", participantesAdicionaisIds: ["c3"],
      dadosEspecificos: { pesquisadores: [json("outro", "Outro")] },
    }), "autor");
    expect(selecao).toEqual({ forma: "dupla", participantesIds: ["c2", "c3"] });
  });

  it("converte pesquisadores antigos em Com outros Conectores sem o autor e sem entradas sem perfil", () => {
    const pesquisadores = [json("autor", "Autora"), json("c2", "Dois"), json("c2", "Dois"), json("aut", "Autorização", "Serra", "autorizacao"), "Nome livre"];
    const antigo = registro({ formaRealizacao: null, dadosEspecificos: { pesquisadores } });
    expect(selecaoParticipantesArticulacao(antigo, "autor")).toEqual({ forma: "dupla", participantesIds: ["c2"] });
    expect(conhecidosParticipantesArticulacao(antigo).map(({ id }) => id)).toEqual(["autor", "c2"]);
    expect(pesquisadoresPreservados(pesquisadores)).toEqual([json("aut", "Autorização", "Serra", "autorizacao"), "Nome livre"]);
  });

  it("mantém registro novo e antigo sem pesquisadores sem forma pré-selecionada", () => {
    expect(selecaoParticipantesArticulacao(undefined, "autor")).toEqual({ forma: "", participantesIds: [] });
    expect(selecaoParticipantesArticulacao(registro({ dadosEspecificos: {} }), "autor")).toEqual({ forma: "", participantesIds: [] });
  });

  it.each([
    ["individual", { forma: "individual" as const, participantesIds: [] }, undefined],
    ["com outros", { forma: "dupla" as const, participantesIds: ["c2", "c3"] }, undefined],
    ["sem forma", { forma: "" as const, participantesIds: [] }, "Selecione a forma de realização."],
    ["mais de 4 outros", { forma: "dupla" as const, participantesIds: ["c2", "c3", "c4", "c5", "c6"] }, "no máximo 5 Conectores"],
  ])("payload %s passa pela mesma validação de registrarAtividade", (_caso, participantes, erroEsperado) => {
    const dados = montarDadosArticulacao({
      respostas: { categoria: "Outros", titulo_atividade: "Oficina" }, evidenciasIds: [], participantes,
      conhecidos: ["c2", "c3", "c4", "c5", "c6"].map((id) => ({ id, nome: id, nucleo: "Serra" })),
    });
    const ids = [...(dados.conectorParticipanteId ? [dados.conectorParticipanteId] : []), ...(dados.participantesAdicionaisIds ?? [])];
    const erro = erroParticipantes({ forma: dados.formaRealizacao ?? "", participantesIds: ids }, "autor");
    if (erroEsperado) expect(erro).toContain(erroEsperado);
    else expect(erro).toBeUndefined();
    expect(ids).toEqual(participantes.forma === "dupla" ? participantes.participantesIds : []);
  });
});
