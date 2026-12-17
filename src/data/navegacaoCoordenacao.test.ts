import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ITENS_MENU_COORDENACAO, tituloAbaCoordenacao } from "@/data/navegacaoCoordenacao";

const dashboard = readFileSync("src/routes/_authenticated/coordenacao.tsx", "utf8");

describe("catálogo único da navegação da Coordenação", () => {
  it("mantém destinos únicos para as doze opções, com Relatórios sem destino", () => {
    expect(ITENS_MENU_COORDENACAO).toHaveLength(12);
    const destinos = ITENS_MENU_COORDENACAO.flatMap(({ destino }) => destino ? [destino] : []);
    expect(new Set(destinos).size).toBe(destinos.length);
    const relatorios = ITENS_MENU_COORDENACAO.find(({ id }) => id === "relatorios");
    expect(relatorios).toMatchObject({ tipo: "em-breve", destino: null, estado: "em breve" });
  });

  it("mantém H1 e título da aba da página como Visão geral para as âncoras", () => {
    const secoes = ITENS_MENU_COORDENACAO.filter(({ tipo }) => tipo === "secao");
    for (const item of secoes) {
      expect(item.tituloPagina).toBe("Visão geral");
      expect(item.tituloAba).toBe(tituloAbaCoordenacao("Visão geral"));
      expect(item.destino).toContain(`#${item.secaoId}`);
      expect(dashboard).toContain(`id="${item.secaoId}" tabIndex={-1}`);
      expect(dashboard).toContain(`id="titulo-${item.secaoId}"`);
    }
    expect(dashboard).toContain('titulo={itemMenuCoordenacaoPorId("visao-geral").tituloPagina}');
  });

  it("usa H2 igual ao rótulo nos destinos de seção", () => {
    for (const item of ITENS_MENU_COORDENACAO.filter(({ tipo }) => tipo === "secao")) {
      expect(dashboard).toContain(`>${item.rotulo}</h2>`);
    }
  });

  it("aplica um único sufixo de Coordenação aos títulos das rotas reais do painel", () => {
    const reais = ITENS_MENU_COORDENACAO.filter(({ tipo }) => tipo === "rota");
    for (const item of reais) {
      expect(item.tituloAba.endsWith(" — Coordenação")).toBe(true);
      expect(item.tituloAba.match(/— Coordenação/g)).toHaveLength(1);
    }
    expect(tituloAbaCoordenacao("Central de aprovações")).toBe("Central de aprovações — Coordenação");
  });

  it("leva Ambientes à aba própria da Central e Atividades ao histórico filtrado", () => {
    expect(ITENS_MENU_COORDENACAO.find(({ id }) => id === "ambientes")?.destino).toBe("/admin-mapeamentos?aba=ambientes");
    expect(ITENS_MENU_COORDENACAO.find(({ id }) => id === "atividades")?.destino).toBe("/coordenacao?tipo=atividades#atividades");
    expect(ITENS_MENU_COORDENACAO.find(({ id }) => id === "atividades")?.abaCentral).toBe("Atividades e iniciativas");
    expect(dashboard).toContain('busca.tipo === "atividades" ? "atividade" : ""');
  });

  it("usa o catálogo nos títulos e redireciona a rota descontinuada de relatórios", () => {
    const central = readFileSync("src/routes/_authenticated/admin-mapeamentos.tsx", "utf8");
    const mapa = readFileSync("src/routes/_authenticated/mapa.tsx", "utf8");
    const relatorios = readFileSync("src/routes/_authenticated/relatorios.tsx", "utf8");
    const menu = readFileSync("src/components/coordenacao/NavegacaoCoordenacao.tsx", "utf8");
    expect(central).toContain('itemMenuCoordenacaoPorId("central-aprovacoes").tituloPagina');
    expect(mapa).toContain('itemMenuCoordenacaoPorId("mapa-nucleos").tituloPagina');
    expect(relatorios).toContain('<Navigate to="/coordenacao" replace />');
    expect(menu).not.toContain("/relatorios");
    for (const item of ITENS_MENU_COORDENACAO) expect(menu).not.toContain(`"${item.rotulo}"`);
  });
});
