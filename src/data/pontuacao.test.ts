import { describe, expect, it } from "vitest";
import { missoesTerritorio } from "@/data/missoes.config";
import { calcularMissoes, reconciliarPontuacaoHistorica, somarPontuacao, type ContribuicaoMissao } from "@/data/pontuacao";

const aprovados = (missaoId: string, quantidade: number): ContribuicaoMissao[] =>
  Array.from({ length: quantidade }, (_, i) => ({ id: `${missaoId}-${i}`, missaoId, statusValidacao: "aprovado" }));
const pontos = (registros: ContribuicaoMissao[]) => somarPontuacao(calcularMissoes(registros));

describe("pontuação compartilhada preservada", () => {
  it("sem contribuições aprovadas concede zero pontos", () => {
    expect(pontos([])).toBe(0);
  });
  it("contribuições pendentes não concedem pontos", () => {
    expect(pontos(Array.from({ length: 10 }, (_, i) => ({ id: `pendente-${i}`, missaoId: "exp-mapear-ator", statusValidacao: "em_validacao" as const })))).toBe(0);
  });
  it("ajustes solicitados não concedem pontos", () => {
    expect(pontos([{ id: "ajuste-1", missaoId: "exp-mapear-ator", statusValidacao: "ajustes_solicitados" }])).toBe(0);
  });
  it("missão legada não concede XP antes de atingir a antiga meta", () => {
    expect(pontos(aprovados("exp-mapear-ator", 9))).toBe(0);
  });
  it("missão legada continua sem XP mesmo quando atinge a antiga meta", () => {
    expect(pontos(aprovados("exp-mapear-ator", 10))).toBe(0);
  });
  it("aprovações excedentes de missão legada não concedem XP", () => {
    expect(pontos(aprovados("exp-mapear-ator", 30))).toBe(0);
    expect(calcularMissoes(aprovados("exp-mapear-ator", 30)).find(m => m.id === "exp-mapear-ator")?.progressoAtual).toBe(10);
  });
  it("preserva bloqueio de conclusão por pendência adicional", () => {
    expect(pontos([...aprovados("exp-mapear-ator", 10), { id: "pendente-extra", missaoId: "exp-mapear-ator", statusValidacao: "em_validacao" }])).toBe(0);
  });
  it("preserva bloqueio de conclusão por ajustes adicionais", () => {
    expect(pontos([...aprovados("exp-mapear-ator", 10), { id: "ajuste-extra", missaoId: "exp-mapear-ator", statusValidacao: "ajustes_solicitados" }])).toBe(0);
  });
  it("Ambiente paga 50 XP por cadastro aprovado, sem limite de quantidade", () => {
    expect(pontos(aprovados("exp-ambiente", 1))).toBe(50);
    expect(pontos(aprovados("exp-ambiente", 5))).toBe(250);
    expect(pontos(aprovados("exp-ambiente", 8))).toBe(400);
    const missao = calcularMissoes(aprovados("exp-ambiente", 8)).find(({ id }) => id === "exp-ambiente");
    expect(missao?.status).not.toBe("concluida");
    expect(missao?.metaTotal).toBe(0);
  });
  it("cadastros pendentes de Ambiente não concluem a missão nem concedem XP", () => {
    const calculadas = calcularMissoes(Array.from({ length: 5 }, (_, i) => ({
      id: `pendente-${i}`,
      missaoId: "exp-ambiente",
      statusValidacao: "em_validacao" as const,
    })));
    const ambiente = calculadas.find((missao) => missao.id === "exp-ambiente");
    expect(ambiente?.status).not.toBe("concluida");
    expect(somarPontuacao(calculadas)).toBe(0);
  });
  it("cadastro de Ambiente em ajustes não concede XP", () => {
    expect(pontos([{ id: "ambiente-ajustes", missaoId: "exp-ambiente", statusValidacao: "ajustes_solicitados" }])).toBe(0);
  });
  it("uma aprovação de Ambiente pontua sem depender de outros cadastros pendentes", () => {
    const calculadas = calcularMissoes([
      { id: "ambiente-aprovado", missaoId: "exp-ambiente", statusValidacao: "aprovado" },
      { id: "ambiente-pendente", missaoId: "exp-ambiente", statusValidacao: "em_validacao" },
    ]);
    const missao = calculadas.find(({ id }) => id === "exp-ambiente");
    expect(missao?.status).toBe("andamento");
    expect(somarPontuacao(calculadas)).toBe(50);
  });
  it("deduplica o mesmo cadastro aprovado de Ambiente", () => {
    const cadastro = { id: "ambiente-1", missaoId: "exp-ambiente", statusValidacao: "aprovado" as const };
    const calculadas = calcularMissoes([cadastro, cadastro]);
    const ambiente = calculadas.find((missao) => missao.id === "exp-ambiente");
    expect(ambiente?.progressoAtual).toBe(1);
    expect(somarPontuacao(calculadas)).toBe(50);
  });
  it("nao pontua atividade legada de escuta; OUVIR e contado por entrevista", () => {
    expect(pontos([{ id: "escuta-legada", missaoId: "exp-escuta", statusValidacao: "aprovado", pontuavel: false }])).toBe(0);
  });
  it("conta um mesmo ID apenas uma vez e usa o estado aprovado", () => {
    const calculadas = calcularMissoes([
      { id: "ambiente-unico", missaoId: "exp-ambiente", statusValidacao: "em_validacao" },
      { id: "ambiente-unico", missaoId: "exp-ambiente", statusValidacao: "aprovado" },
    ]);
    expect(calculadas.find(({ id }) => id === "exp-ambiente")?.progressoAtual).toBe(1);
    expect(somarPontuacao(calculadas)).toBe(50);
  });
  it("não paga metas e mantém o cálculo por registro das missões oficiais", () => {
    const metasComRecompensa = missoesTerritorio.filter((missao) => !missao.pontuacaoPorRegistro);
    expect(pontos(metasComRecompensa.filter((m) => m.ativo).flatMap(m => aprovados(m.id, m.metaTotal)))).toBe(0);
    expect(pontos([...aprovados("exp-ambiente", 2), ...aprovados("rec-mapeamento-suporte", 3)])).toBe(220);
  });
  it("calcula XP oficial por entrevista e exclui metas legadas", () => {
    const entrevistas = Array.from({ length: 6 }, (_, i) => ({ id: `entrevista-${i}`, missaoId: "exp-escuta", statusValidacao: "aprovado" as const }));
    const legados = [...aprovados("exp-mapear-ator", 10), ...aprovados("des-iniciativa", 5), ...aprovados("des-oportunidade", 4)];
    expect(pontos(entrevistas)).toBe(600);
    expect(pontos([...entrevistas, ...legados])).toBe(600);
    expect(missoesTerritorio.filter(({ legado }) => legado).map(({ id }) => id).sort()).toEqual(["des-iniciativa", "des-oportunidade", "exp-mapear-ator"]);
    expect(reconciliarPontuacaoHistorica(80, 80)).toBe(80);
    expect(reconciliarPontuacaoHistorica(40, 80)).toBe(80);
    expect(reconciliarPontuacaoHistorica(80, 40)).toBe(80);
  });
});
