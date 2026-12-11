import { describe, expect, it } from "vitest";
import {
  conferirRespostasEspecificas,
  instrucoesPreenchimento,
  orientacaoObservacoes,
  perguntasPorTipo,
  validarPerguntas,
  tiposAmbiente,
} from "@/data/mapeamentoAmbiente";

describe("questionário oficial de Mapeamento de ambientes", () => {
  it("mantém a quantidade oficial de perguntas para cada tipo", () => {
    expect(
      Object.fromEntries(
        Object.entries(perguntasPorTipo).map(([tipo, perguntas]) => [tipo, perguntas.length]),
      ),
    ).toEqual({
      incubadora: 7,
      aceleradora: 6,
      parque_tecnologico: 6,
      hub_inovacao: 6,
      nit: 4,
      outro: 5,
    });
  });

  it("permite seleção múltipla somente nos três itens explicitamente marcados", () => {
    const multiplas = Object.values(perguntasPorTipo)
      .flat()
      .filter((pergunta) => pergunta.selecao === "multipla")
      .map((pergunta) => pergunta.id)
      .sort();
    expect(multiplas).toEqual(["atividadesHub", "competenciasNit", "tiposInstituicoes"]);
  });

  it("preserva as instruções oficiais e a orientação final", () => {
    expect(instrucoesPreenchimento).toEqual([
      "Preencher os campos abertos com o máximo de detalhe possível.",
      "Caso não haja informação disponível, assinalar “Não sei informar” ou “Não se aplica”.",
      "Para questões de múltipla escolha, marcar todas as alternativas aplicáveis.",
    ]);
    expect(orientacaoObservacoes).toBe(
      "Utilize este espaço para registrar qualquer informação adicional que considere relevante sobre o ambiente de inovação mapeado (ex.: parcerias estratégicas, desafios enfrentados, planos de expansão, etc.).",
    );
  });

  it("exige o complemento quando uma resposta selecionada pede especificação", () => {
    const pergunta = perguntasPorTipo.aceleradora[0];
    expect(pergunta).toBeDefined();
    const erros = validarPerguntas("aceleradora", {
      modeloAceleracao: "modeloAceleracao_4",
    });
    expect(erros["modeloAceleracao"]).toBeUndefined();
    expect(erros["modeloAceleracao_detalhe_modeloAceleracao_4"]).toBe("Especifique a resposta.");
  });

  it.each(tiposAmbiente)("limita as respostas de $label aos campos ativos do catálogo", ({ value }) => {
    const preenchidas = Object.fromEntries(perguntasPorTipo[value].map((pergunta) => {
      const primeira = pergunta.opcoes?.find((opcao) => !opcao.complemento)?.valor;
      if (pergunta.tipo === "escolha") {
        return [pergunta.id, pergunta.selecao === "multipla" ? [primeira] : primeira];
      }
      if (pergunta.tipo === "numero") return [pergunta.id, "12"];
      if (pergunta.tipo === "texto") return [pergunta.id, "Informação do ambiente"];
      return [pergunta.id, false];
    }));
    const resultado = conferirRespostasEspecificas(value, {
      ...preenchidas,
      outroQuestionario: "Descartar",
      vinculoInstitucional_detalhe: "Descartar se a resposta for Não",
    }, true);
    expect(resultado.erros).toEqual({});
    expect(resultado.respostas).toEqual(preenchidas);
  });

  it("rejeita opções fora do catálogo e tipos incompatíveis mesmo no rascunho", () => {
    const entrada = {
      quantidadeInstalados: "doze",
      tiposInstituicoes: "tiposInstituicoes_0",
      modeloGestaoParque: "modeloAceleracao_0",
    };
    const { erros, respostas } = conferirRespostasEspecificas("parque_tecnologico", entrada, false);
    expect(Object.keys(erros).sort()).toEqual(Object.keys(entrada).sort());
    expect(respostas).toEqual({});
  });
});
