import { describe, expect, it } from "vitest";
import { apresentacaoDoMovimento, apresentacaoMissoes, textosPontuacaoCartao } from "@/data/missoes.apresentacao";
import { missoesTerritorio } from "@/data/missoes.config";
import { movimentoPorMissao, missoesDoMovimento, ordemMovimentos } from "@/data/movimentos";

const bloco = apresentacaoMissoes.reconhecer;
if (!bloco) throw new Error("Bloco de apresentação de Reconhecer ausente");

describe("Apresentação de Reconhecer — Dados Secundários", () => {
  it("exibe o subtítulo oficial", () => {
    expect(bloco.subtitulo).toBe("Dados Secundários");
  });

  it("são exatamente dois cartões, na ordem aprovada", () => {
    expect(bloco.cartoes.map((c) => c.titulo)).toEqual([
      "Mapeamento de ambientes",
      "Mapeamento de suporte",
    ]);
  });

  it("reproduz as descrições aprovadas", () => {
    expect(bloco.cartoes[0]?.descricao).toBe(
      "Identifique e registre ambientes que promovem a inovação no território.",
    );
    expect(bloco.cartoes[1]?.descricao).toBe(
      "Identifique e registre mecanismos de apoio e incentivo à inovação no território.",
    );
  });

  it("lista as categorias de ambientes", () => {
    expect(bloco.cartoes[0]?.categorias).toEqual([
      "Incubadora",
      "Aceleradora",
      "Parque Tecnológico",
      "NIT",
      "Outros (especificar)",
    ]);
  });

  it("lista as categorias de suporte", () => {
    expect(bloco.cartoes[1]?.categorias).toEqual([
      "Leis",
      "Programas de Inovação",
      "Editais de Fomento",
      "Órgãos Públicos",
      "Feiras e Eventos de Inovação",
      "Pesquisa",
      "Outros (especificar)",
    ]);
  });

  it("usa os botões e os pontos informativos aprovados", () => {
    expect(bloco.cartoes.map((c) => c.cta)).toEqual(["Cadastrar ambiente", "Cadastrar suporte"]);
    expect(bloco.cartoes.map((c) => c.pontosAprovacao)).toEqual([50, 40]);
  });

  it("gera os destaques e auxiliares definidos para cada modalidade", () => {
    expect(bloco.cartoes.map(textosPontuacaoCartao)).toEqual([
      {
        destaque: "+50 XP",
        auxiliar: "Cada cadastro realizado gera 50 XP após validação da Coordenação.",
      },
      {
        destaque: "+40 XP",
        auxiliar: "Cada cadastro realizado gera 40 XP após validação da Coordenação.",
      },
    ]);
  });

  it("as missões de Ambiente e Suporte não têm meta nem recompensa de conclusão", () => {
    for (const missaoId of ["exp-ambiente", "rec-mapeamento-suporte"]) {
      const missao = missoesTerritorio.find((item) => item.id === missaoId);
      expect(missao?.metaTotal).toBe(0);
      expect(missao?.pontuacaoPorRegistro).toBe(true);
      expect(missao?.conquista).toBeUndefined();
    }
  });

  it("não exibe conquistas, metas ou pontuações antigas nos cartões", () => {
    for (const cartao of bloco.cartoes) {
      expect(cartao).not.toHaveProperty("conquista");
      expect(cartao).not.toHaveProperty("metaTotal");
      expect(cartao).not.toHaveProperty("pontuacaoAnterior");
    }
    expect(bloco.cartoes.map((c) => c.pontosAprovacao).join()).not.toContain("180");
  });

  it("preserva o identificador legado da missão de ambientes", () => {
    expect(bloco.cartoes[0]?.missaoId).toBe("exp-ambiente");
    expect(missoesTerritorio.some((m) => m.id === "exp-ambiente")).toBe(true);
    expect(movimentoPorMissao["exp-ambiente"]).toBe("reconhecer");
  });

  it("vincula suporte ao registro específico e à missão central aprovada", () => {
    expect(bloco.cartoes[1]?.missaoId).toBe("rec-mapeamento-suporte");
    expect(missoesTerritorio.some((m) => m.id === "rec-mapeamento-suporte")).toBe(true);
  });

  it("a apresentação nunca define associação de movimento", () => {
    for (const mov of ordemMovimentos) {
      for (const cartao of apresentacaoMissoes[mov]?.cartoes ?? []) {
        if (cartao.missaoId) expect(movimentoPorMissao[cartao.missaoId]).toBe(mov);
      }
    }
  });

  it("monta os cinco cards ARTICULAR a partir das missões ativas e mantém suas regras de recompensa", () => {
    const missoesArticulacao = missoesDoMovimento(missoesTerritorio, "articular") as unknown as Parameters<typeof apresentacaoDoMovimento>[1];
    const resultado = apresentacaoDoMovimento("articular", missoesArticulacao);
    expect(resultado.bloco?.cartoes.map((cartao) => cartao.missaoId)).toEqual([
      "con-articulacao",
      "tra-articulacoes-realizadas",
      "con-conexao-atores",
      "con-outro-nucleo",
      "tra-mobilizar",
    ]);
    expect(resultado.missoes).toEqual([]);
    const articulacoes = resultado.bloco!.cartoes;
    expect(articulacoes.map((cartao) => cartao.pontuacaoPorRegistro)).toEqual([false, true, false, false, false]);
    expect(textosPontuacaoCartao(articulacoes[0]!)).toMatchObject({ destaque: "+200 pts ao concluir", auxiliar: "" });
    expect(textosPontuacaoCartao(articulacoes[1]!)).toMatchObject({ destaque: "+50 XP" });
  });

  it("inclui suporte às missões centrais de Reconhecer no banco de regras", () => {
    expect(missoesDoMovimento(missoesTerritorio, "reconhecer").map((m) => m.id).sort()).toEqual([
      "des-iniciativa",
      "exp-ambiente",
      "exp-mapear-ator",
      "rec-mapeamento-suporte",
    ]);
  });

  it("não altera a apresentação de Ouvir, Traduzir e Articular", () => {
    expect(apresentacaoMissoes.ouvir).toBeUndefined();
    expect(apresentacaoMissoes.traduzir).toBeUndefined();
    expect(apresentacaoMissoes.articular).toBeUndefined();
  });
});
