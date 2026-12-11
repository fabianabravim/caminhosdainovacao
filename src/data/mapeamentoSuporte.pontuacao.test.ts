import { describe, expect, it } from "vitest";
import { calcularMissoes, somarPontuacao } from "@/data/pontuacao";
import { contribuicoesProgressoSuporte } from "@/data/mapeamentoSuporte";

const suporte = (status: "em_validacao" | "ajustes_solicitados" | "aprovado", id = "suporte-1") =>
  contribuicoesProgressoSuporte([{
    id, municipio: null, tipo: "programa", status, criado_em: "2026-12-04T12:00:00.000Z",
  }])[0]!;

describe("missão de mapeamento de suporte", () => {
  it("cadastro pendente não conclui a missão nem concede XP", () => {
    const calculadas = calcularMissoes([suporte("em_validacao")]);
    const missao = calculadas.find(({ id }) => id === "rec-mapeamento-suporte");
    expect(missao?.status).toBe("validacao");
    expect(missao?.progressoAtual).toBe(0);
    expect(somarPontuacao(calculadas)).toBe(0);
  });

  it("cadastro enviado para ajustes não concede XP", () => {
    expect(somarPontuacao(calcularMissoes([suporte("ajustes_solicitados")]))).toBe(0);
  });

  it("uma aprovação concede XP mesmo com outro cadastro pendente", () => {
    const calculadas = calcularMissoes([
      suporte("aprovado", "suporte-aprovado"),
      suporte("em_validacao", "suporte-pendente"),
    ]);
    const missao = calculadas.find(({ id }) => id === "rec-mapeamento-suporte");
    expect(missao?.status).toBe("andamento");
    expect(somarPontuacao(calculadas)).toBe(40);
  });

  it("cada cadastro aprovado concede 40 XP sem concluir missão ou meta", () => {
    const calculadas = calcularMissoes([suporte("aprovado")]);
    const missao = calculadas.find(({ id }) => id === "rec-mapeamento-suporte");
    expect(missao?.status).toBe("andamento");
    expect(missao?.metaTotal).toBe(0);
    expect(missao?.progressoAtual).toBe(1);
    expect(somarPontuacao(calculadas)).toBe(40);
  });

  it("acumula 40 XP por aprovação e mantém os rascunhos fora do cálculo", () => {
    const aprovados = [suporte("aprovado", "suporte-1"), suporte("aprovado", "suporte-2")];
    const rascunho = contribuicoesProgressoSuporte([{
      id: "suporte-draft", municipio: null, tipo: "programa", status: "rascunho", criado_em: "2026-12-04T12:00:00.000Z",
    }]);
    const calculadas = calcularMissoes([...aprovados, ...rascunho]);
    const missao = calculadas.find(({ id }) => id === "rec-mapeamento-suporte");
    expect(missao?.status).not.toBe("concluida");
    expect(missao?.progressoAtual).toBe(2);
    expect(somarPontuacao(calculadas)).toBe(80);
  });

  it("o mesmo cadastro não gera pontuação duplicada", () => {
    const cadastro = { id: "suporte-1", municipio: null, tipo: "programa", status: "aprovado" as const, criado_em: "2026-12-04T12:00:00.000Z" };
    const calculadas = calcularMissoes(contribuicoesProgressoSuporte([cadastro, cadastro]));
    const missao = calculadas.find(({ id }) => id === "rec-mapeamento-suporte");
    expect(missao?.progressoAtual).toBe(1);
    expect(somarPontuacao(calculadas)).toBe(40);
  });
});
