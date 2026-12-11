import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { identificacaoSuporte, perguntasPorTipoDeSuporte, tiposSuporte } from "./mapeamentoSuporte";
import type { PerguntaSuporte } from "./mapeamentoSuporte";

describe("instrumento de Mapeamento de suporte", () => {
  it("preserva os sete tipos e o número oficial de perguntas", () => {
    expect(tiposSuporte.map(({ rotulo }) => rotulo)).toEqual([
      "Lei", "Programa de Inovação", "Edital de Fomento", "Órgão Público",
      "Feiras e Eventos", "Pesquisa", "Outros",
    ]);
    expect(tiposSuporte.map(({ id }) => perguntasPorTipoDeSuporte[id].length)).toEqual([3, 7, 6, 6, 4, 6, 5]);
  });

  it("mantém Submetidas e Aprovadas como campos da mesma pergunta de Edital", () => {
    expect(perguntasPorTipoDeSuporte.edital.find(({ id }) => id === "propostas")).toMatchObject({
      tipo: "texto", campos: ["Submetidas:", "Aprovadas:"],
    });
  });

  it("permite múltiplas respostas nas cinco perguntas validadas", () => {
    const perguntas = [identificacaoSuporte.publicoAlvo, ...Object.values(perguntasPorTipoDeSuporte).flat()];
    expect(perguntas.filter((pergunta) => pergunta.tipo === "escolha" && pergunta.modalidade === "multipla")
      .map(({ id }) => id)).toEqual(["publicoAlvo", "instrumentos", "linhasAcao", "competencias", "publicoEvento"]);
  });

  it("mantém a validação de alternativas, complementos e campos sincronizada com o SQL", () => {
    const sql = readFileSync("supabase/migrations/20261130000100_catalogo_e_evidencias_suporte.sql", "utf8");
    const regras = (p: PerguntaSuporte) => p.tipo === "texto"
      ? { id: p.id, campos: p.campos.length || 1 }
      : { id: p.id, max: p.modalidade === "multipla" ? p.opcoes.length : 1, opcoes: p.opcoes.map((o) => typeof o !== "string") };
    const bloco = sql.split("$catalogo$")[1];
    expect(bloco).toBeDefined();
    expect(JSON.parse(bloco!)).toEqual({
      geral: [{ id: "objetivo", campos: 1 }, regras(identificacaoSuporte.publicoAlvo)],
      tipos: Object.fromEntries(Object.entries(perguntasPorTipoDeSuporte).map(([id, perguntas]) => [id, perguntas.map(regras)])),
    });
  });
});
