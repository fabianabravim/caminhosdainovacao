import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FaixaIndicadoresHero } from "./FaixaIndicadoresHero";
import { INDICADORES_HERO } from "./indicadoresHero";

afterEach(cleanup);

const textoDe = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";

describe("faixa de indicadores do herói da home", () => {
  it("a constante centraliza os quatro valores fixos, na ordem da faixa", () => {
    expect(INDICADORES_HERO.map(({ valor, rotulo }) => [valor, rotulo])).toEqual([
      [14, "Núcleos Territoriais"],
      [28, "Conectores"],
      [78, "Municípios capixabas"],
      [4, "Movimentos da ROTA"],
    ]);
  });

  it("renderiza os quatro indicadores com número e rótulo, legíveis como 'número rótulo'", () => {
    const { container } = render(<FaixaIndicadoresHero />);
    const itens = [...container.querySelectorAll("[data-indicador-hero]")];
    expect(itens).toHaveLength(4);
    expect(itens.map((item) => textoDe(item))).toEqual([
      "14 Núcleos Territoriais",
      "28 Conectores",
      "78 Municípios capixabas",
      "4 Movimentos da ROTA",
    ]);
    for (const item of itens) {
      expect(item.querySelector("strong")?.textContent).toMatch(/^\d+$/);
      expect(item.querySelector("span")?.textContent?.trim()).not.toBe("");
    }
  });

  it("não contém mais 'Inteligência territorial', 'ES' como número nem '+' decorativo", () => {
    const { container } = render(<FaixaIndicadoresHero />);
    expect(container.textContent).not.toMatch(/Inteligência territorial/i);
    const valores = [...container.querySelectorAll("strong")].map((el) => el.textContent?.trim());
    expect(valores).not.toContain("ES");
    expect(valores).not.toContain("+");
    expect(container.textContent).not.toContain("+");
  });

  it("mantém a estrutura e as classes da faixa (grade de 2/4 colunas e divisórias)", () => {
    const { container } = render(<FaixaIndicadoresHero />);
    const grade = container.querySelector(".home-hero-stats > .home-hero-stats-grid")!;
    expect(grade.className).toContain("grid-cols-2");
    expect(grade.className).toContain("sm:grid-cols-4");
    for (const item of grade.children) {
      expect(item.className).toBe("border-primary-foreground/15 px-4 py-5 odd:border-r sm:border-r sm:last:border-r-0");
    }
  });
});
