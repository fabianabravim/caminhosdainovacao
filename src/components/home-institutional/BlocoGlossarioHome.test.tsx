import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FaixaIndicadoresHero } from "./FaixaIndicadoresHero";
import { BlocoGlossarioHome } from "./BlocoGlossarioHome";
import { GLOSSARIO_HOME } from "./glossarioHome";
import { INDICADORES_HERO, TOTAL_NUCLEOS_TERRITORIAIS } from "./indicadoresHero";

afterEach(cleanup);

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf8");

describe("glossário da home: Núcleo Territorial e Conector", () => {
  it("renderiza os dois termos como dl, com dt seguido do seu dd, sem tooltip", () => {
    const { container } = render(<BlocoGlossarioHome />);
    const dl = container.querySelector("dl.home-glossario-lista")!;
    expect(dl).toBeTruthy();
    const itens = [...dl.children];
    expect(itens).toHaveLength(2);
    expect(
      itens.map((item) => [...item.children].map((filho) => [filho.tagName, filho.textContent])),
    ).toEqual([
      [
        ["DT", "Núcleo Territorial"],
        [
          "DD",
          "Cada um dos 14 territórios em que o projeto organiza o Espírito Santo. Um Núcleo Territorial reúne municípios próximos e orienta o trabalho local.",
        ],
      ],
      [
        ["DT", "Conector"],
        [
          "DD",
          "Pessoa que atua em um Núcleo Territorial ligando pessoas, iniciativas e oportunidades de inovação do território, pelos quatro movimentos da ROTA: Reconhecer, Ouvir, Traduzir e Articular.",
        ],
      ],
    ]);
    expect(within(container as HTMLElement).getByText("Para começar")).toBeTruthy();
    expect(container.querySelector("[title], [role='tooltip'], a")).toBeNull();
  });

  it("o 14 vem da mesma constante da faixa do herói, sem número duplicado no glossário", () => {
    const nucleos = INDICADORES_HERO.find((i) => i.id === "nucleos")!;
    expect(nucleos.valor).toBe(TOTAL_NUCLEOS_TERRITORIAIS);
    expect(GLOSSARIO_HOME[0]!.definicao).toContain(`Cada um dos ${TOTAL_NUCLEOS_TERRITORIAIS} territórios`);
    const fonte = ler("src/components/home-institutional/glossarioHome.ts");
    expect(fonte).not.toMatch(/\b14\b/);
    expect(fonte).toContain("TOTAL_NUCLEOS_TERRITORIAIS");
  });

  it("na home, fica logo depois da faixa de números, dentro do herói e antes da seção seguinte", () => {
    const rota = ler("src/routes/index.tsx");
    expect(rota).toMatch(/<FaixaIndicadoresHero \/>\s*<BlocoGlossarioHome \/>\s*<\/section>\s*<HomeSections/);
    expect(rota.match(/<BlocoGlossarioHome \/>/g)).toHaveLength(1);
  });

  it("CSS: 1 coluna no celular, 2 a partir de 768px, texto de 16px no celular e sem estouro horizontal", () => {
    const css = ler("src/components/home-institutional/home.css");
    const bloco = (seletor: string, texto = css) => {
      const i = texto.indexOf(`${seletor} {`);
      expect(i).toBeGreaterThanOrEqual(0);
      return texto.slice(i, texto.indexOf("}", i));
    };
    expect(bloco(".home-glossario-lista")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(bloco(".home-glossario-definicao")).toContain("font-size: 1rem");
    expect(bloco(".home-glossario-definicao")).toContain("overflow-wrap: anywhere");
    expect(bloco(".home-glossario-termo")).toContain("font-weight: 700");
    const md = css.slice(css.indexOf("@media (min-width: 768px) {\n  .home-institutional .home-glossario-lista".replace(/\n/g, css.includes("\r\n") ? "\r\n" : "\n")));
    expect(bloco(".home-glossario-lista", md)).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
  });
});

describe("padronização: 'Núcleos Territoriais' na home pública", () => {
  it("a faixa do herói mostra 'Núcleos Territoriais' e não 'Núcleos de Inovação'", () => {
    const { container } = render(<FaixaIndicadoresHero />);
    expect(container.textContent).toContain("Núcleos Territoriais");
    expect(container.textContent).not.toMatch(/Núcleos? de Inovação/);
  });

  it("nenhum arquivo da home pública contém mais 'Núcleo(s) de Inovação'", () => {
    const pasta = "src/components/home-institutional";
    const arquivos = [
      ...readdirSync(resolve(process.cwd(), pasta))
        .filter((nome) => /\.(tsx?|css)$/.test(nome) && !/\.test\.tsx?$/.test(nome))
        .map((nome) => join(pasta, nome)),
      "src/routes/index.tsx",
      "src/components/SiteLayout.tsx",
    ];
    expect(arquivos.length).toBeGreaterThan(5);
    for (const arquivo of arquivos) expect(ler(arquivo), arquivo).not.toMatch(/Núcleos? de Inovação/i);
  });
});
