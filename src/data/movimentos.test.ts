import { describe, expect, it } from "vitest";
import { missoesTerritorio } from "@/data/missoes.config";
import {
  calcularProgressoPorMovimento,
  movimentoPorMissao,
  missoesDoMovimento,
  pontuacaoTotalMovimento,
} from "@/data/movimentos";

const idsOriginais = [
  "exp-mapear-ator", "exp-ambiente", "exp-escuta", "con-articulacao", "con-conexao-atores",
  "con-outro-nucleo", "des-iniciativa", "des-vocacao", "des-oportunidade", "tra-mobilizar",
  "tra-oficina", "tra-resultado", "rec-mapeamento-suporte", "des-mapeamento-oportunidades", "des-mapeamento-lacunas",
  "tra-articulacoes-realizadas",
];

describe("movimentos oficiais", () => {
  it("preserva os IDs existentes e mapeia todas as missões centrais", () => {
    expect(missoesTerritorio.map((m) => m.id).sort()).toEqual([...idsOriginais].sort());
    expect(Object.keys(movimentoPorMissao).sort()).toEqual([...idsOriginais].sort());
    expect(movimentoPorMissao["rec-mapeamento-suporte"]).toBe("reconhecer");
  });

  it("aplica a matriz aprovada (não usa prefixo)", () => {
    expect(movimentoPorMissao["des-iniciativa"]).toBe("reconhecer");
    expect(movimentoPorMissao["exp-escuta"]).toBe("ouvir");
    expect(movimentoPorMissao["des-vocacao"]).toBe("traduzir");
    expect(movimentoPorMissao["des-mapeamento-oportunidades"]).toBe("traduzir");
    expect(movimentoPorMissao["des-mapeamento-lacunas"]).toBe("traduzir");
    expect(movimentoPorMissao["tra-mobilizar"]).toBe("articular");
  });

  it.each([
    ["reconhecer", 4], ["ouvir", 2], ["traduzir", 2], ["articular", 1],
  ] as const)("%s possui %i missões ativas", (movimento, quantidade) => {
    expect(missoesDoMovimento(missoesTerritorio, movimento)).toHaveLength(quantidade);
  });

  it("recompensas fixas 380/400/0/0 e total fixo 780 (sem missões descontinuadas)", () => {
    expect(pontuacaoTotalMovimento(missoesTerritorio, "reconhecer")).toBe(380);
    expect(pontuacaoTotalMovimento(missoesTerritorio, "ouvir")).toBe(400);
    expect(pontuacaoTotalMovimento(missoesTerritorio, "traduzir")).toBe(0);
    expect(pontuacaoTotalMovimento(missoesTerritorio, "articular")).toBe(0);
    expect(missoesTerritorio.filter((m) => !m.pontuacaoPorRegistro && m.ativo).reduce((s, m) => s + m.pontuacao, 0)).toBe(780);
    expect(missoesDoMovimento(missoesTerritorio, "traduzir").map(({ id }) => id)).toEqual([
      "des-mapeamento-oportunidades",
      "des-mapeamento-lacunas",
    ]);
    expect(missoesDoMovimento(missoesTerritorio, "articular").map(({ id }) => id)).toEqual(["tra-articulacoes-realizadas"]);
  });

  it("progresso usa apenas o progresso aprovado e respeita a meta", () => {
    const calc = missoesTerritorio.map((m) => ({
      ...m,
      progressoAtual: m.id === "exp-escuta" ? 99 : 0, // excesso não ultrapassa a meta
    }));
    const p = calcularProgressoPorMovimento(calc);
    expect(p.ouvir).toBe(60); // 6 de 10 (6 escutas + 4 oportunidades)
    expect(p.reconhecer).toBe(0);
    expect(p.traduzir).toBe(0);
  });
});
