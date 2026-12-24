import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("./MediaSection", () => ({ MediaSection: () => <section id="na-midia" /> }));

import { HomeSections } from "./HomeSections";
import { ICONES_IG, IndicacoesGeograficasSection } from "./IndicacoesGeograficasSection";
import { FONTE_RADAR_PI, INDICACOES_GEOGRAFICAS_ES } from "./radarPI";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const homeCss = readFileSync(resolve(process.cwd(), "src/components/home-institutional/home.css"), "utf8");

afterEach(cleanup);

const textoDe = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";
/** Texto de cada filho direto, separado por " | ", para conferir a ordem dos campos. */
const partes = (el: Element | null | undefined) => [...(el?.children ?? [])].map((filho) => textoDe(filho)).join(" | ");

describe("home: Indicações Geográficas do Espírito Santo", () => {
  it("renderiza a seção com id, h2 ligado ao aria-labelledby e a frase de apresentação", () => {
    render(<IndicacoesGeograficasSection />);
    const secao = screen.getByRole("region", { name: "Indicações Geográficas do Espírito Santo" });
    expect(secao.id).toBe("indicacoes-geograficas");
    expect(secao.getAttribute("aria-labelledby")).toBe("home-ig-title");
    expect(screen.getByRole("heading", { level: 2 }).id).toBe("home-ig-title");
    expect(screen.getByText("Produtos e territórios capixabas com Indicação Geográfica reconhecida pelo INPI.")).toBeTruthy();
    expect(screen.getAllByRole("heading").map((h) => h.tagName)).toEqual(["H2", "H3"]);
  });

  it("não mostra mais os cartões de números nem Ufes/Ifes", () => {
    const { container } = render(<IndicacoesGeograficasSection />);
    const texto = textoDe(container);
    for (const numero of ["519", "707", "68.492", "68492", "697"]) expect(texto).not.toContain(numero);
    expect(texto).not.toMatch(/Ufes|Ifes|Patentes|Programas de computador|Marcas|Desenhos industriais/);
    expect(container.querySelector("dl")).toBeNull();
    expect(container.querySelector("table")).toBeNull();
  });

  it("cartão de IGs mantém o texto e exibe as contagens 11 / 9 / 2 e a de alimentos", () => {
    render(<IndicacoesGeograficasSection />);
    const cartao = screen.getByRole("article", { name: "Indicações Geográficas Registradas" });
    expect(textoDe(cartao)).toContain("As Indicações Geográficas valorizam produtos associados à origem e à identidade de um território.");
    const indicadores = within(screen.getByRole("list", { name: "Resumo das Indicações Geográficas" })).getAllByRole("listitem");
    expect(indicadores.map((item) => partes(item))).toEqual([
      "11 | reconhecidas pelo INPI",
      "9 | indicações de procedência",
      "2 | denominações de origem",
    ]);
    expect(cartao.contains(indicadores[0]!)).toBe(true);
    expect(textoDe(cartao.querySelector("[data-alimentos-igs]"))).toBe("9 das 11 são de alimentos");
  });

  it("11 minicartões com nome, produto e selo do tipo, ordenados por ano e nome, sem exibir o ano", () => {
    render(<IndicacoesGeograficasSection />);
    const itens = within(screen.getByRole("list", { name: "Indicações Geográficas reconhecidas pelo INPI" })).getAllByRole("listitem");
    expect(itens).toHaveLength(11);
    const esperadas = [...INDICACOES_GEOGRAFICAS_ES].sort((a, b) => a.ano - b.ano || a.nome.localeCompare(b.nome, "pt-BR"));
    esperadas.forEach((ig, i) => {
      const item = itens[i]!;
      expect(textoDe(item.querySelector(".home-pi-ig-nome"))).toBe(ig.nome);
      expect(textoDe(item.querySelector(".home-pi-ig-produto"))).toBe(ig.produto);
      expect(textoDe(item.querySelector(".home-pi-ig-selo"))).toBe(
        ig.tipo === "Indicação de Procedência" ? "Procedência" : "Denominação de origem",
      );
      expect(item.querySelector(".home-pi-ig-ano")).toBeNull();
      expect(item.textContent).not.toContain(String(ig.ano));
    });
    for (const item of itens) expect(item.textContent).not.toMatch(/\b(19|20)\d{2}\b/);
    expect(itens.map((item) => item.getAttribute("data-ig"))).toEqual([
      "Goiabeiras — Panelas de barro",
      "Cachoeiro de Itapemirim — Mármore",
      "Linhares — Cacau em amêndoas",
      "Região São Bento de Urânia — Inhame",
      "Venda Nova do Imigrante — Socol",
      "Caparaó — Café",
      "Espírito Santo — Café conilon",
      "Montanhas do Espírito Santo — Café",
      "Espírito Santo — Pimenta-do-reino",
      "São Mateus — Pimenta-rosa",
      "Sapê do Norte — Beiju",
    ]);
    const selos = itens.map((item) => textoDe(item.querySelector(".home-pi-ig-selo")));
    expect(selos.filter((t) => t === "Procedência")).toHaveLength(9);
    expect(selos.filter((t) => t === "Denominação de origem")).toHaveLength(2);
    expect(partes(itens[0]!.querySelector(".home-pi-ig-info"))).toBe("Goiabeiras | Panelas de barro | Procedência");
    expect(itens[5]!.getAttribute("data-tipo")).toBe("origem");
    expect(itens[0]!.getAttribute("data-tipo")).toBe("procedencia");
    expect(screen.getByRole("region").textContent).not.toMatch(/março|maio/i);
  });

  it("os 11 minicartões têm a mesma estrutura e classes; a diferença de tipo fica só no selo", () => {
    const { container } = render(<IndicacoesGeograficasSection />);
    const itens = [...container.querySelectorAll("[data-ig]")];
    expect(itens).toHaveLength(11);
    const estrutura = (item: Element) =>
      [item.className, ...[...item.querySelectorAll("*")].filter((el) => el.tagName !== "svg" && el.closest("svg") === null).map((el) => el.className.toString().replace(/home-pi-ig-selo--\w+/, "home-pi-ig-selo--*"))].join(",");
    const primeira = estrutura(itens[0]!);
    for (const item of itens) {
      expect(item.className).toBe("home-pi-ig-item");
      expect(item.getAttribute("style")).toBeNull();
      expect(estrutura(item)).toBe(primeira);
    }
    const origem = itens.filter((item) => item.getAttribute("data-tipo") === "origem");
    expect(origem.map((item) => item.getAttribute("data-ig"))).toEqual(["Caparaó — Café", "Montanhas do Espírito Santo — Café"]);
    for (const item of origem) {
      expect(item.querySelector(".home-pi-ig-selo")!.className).toBe("home-pi-ig-selo home-pi-ig-selo--origem");
    }
    // Nenhuma regra de CSS diferencia o minicartão pelo tipo (sem borda lateral nos de Denominação de origem).
    expect(homeCss).not.toMatch(/\.home-pi-ig-item\[data-tipo/);
    expect(homeCss).not.toMatch(/home-pi-ig-item[^{]*\{[^}]*border-left/);
    expect(homeCss).toMatch(/\.home-pi-ig-selo--procedencia\s*\{[^}]*border:/);
    expect(homeCss).toMatch(/\.home-pi-ig-selo--origem\s*\{[^}]*background:/);
  });

  it("cartão em duas faixas: apresentação + indicadores em cima, minicartões e fonte embaixo", () => {
    const { container } = render(<IndicacoesGeograficasSection />);
    const cartao = screen.getByRole("article", { name: "Indicações Geográficas Registradas" });
    const corpo = cartao.querySelector(":scope > .home-pi-ig-corpo")!;
    expect([...corpo.children].map((el) => el.className)).toEqual(["home-pi-ig-intro", "home-pi-ig-colecao"]);
    const intro = corpo.querySelector(":scope > .home-pi-ig-intro")!;
    expect([...intro.children].map((el) => el.className)).toEqual(["home-pi-ig-apresentacao", "home-pi-ig-numeros"]);
    const apresentacao = intro.querySelector(".home-pi-ig-apresentacao")!;
    expect(apresentacao.querySelector("h3")?.textContent).toBe("Indicações Geográficas Registradas");
    expect(apresentacao.querySelector(".home-pi-ig-texto")).toBeTruthy();
    const numeros = intro.querySelector(".home-pi-ig-numeros")!;
    expect([...numeros.children].map((el) => el.className)).toEqual(["home-pi-ig-indicadores", "home-pi-ig-alimentos"]);
    expect(corpo.querySelectorAll(".home-pi-ig-colecao [data-ig]")).toHaveLength(11);
    expect([...cartao.children].map((el) => el.className)).toEqual(["home-pi-ig-corpo", "home-pi-ig-rodape"]);
    expect(container.querySelector(".home-pi-ig-rodape .home-pi-source")).toBeTruthy();
    // Desktop só por CSS: faixa superior em 2 colunas e grade de minicartões em largura total.
    expect(homeCss).toMatch(/@media \(min-width: 1024px\) \{\s*\.home-institutional \.home-pi-ig-intro \{\s*display: grid;/);
    expect(homeCss).toMatch(/@media \(min-width: 1024px\) \{\s*\.home-institutional \.home-pi-ig-lista \{\s*grid-template-columns: repeat\(auto-fill, minmax\(240px, 1fr\)\);/);
  });

  it("uma única lista com botão (aria-expanded/aria-controls) que expande abaixo de 768px, sem <details>", () => {
    const { container } = render(<IndicacoesGeograficasSection />);
    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelector("summary")).toBeNull();
    const botao = screen.getByRole("button", { name: "Ver as 11 Indicações Geográficas" });
    const lista = container.querySelector("ul.home-pi-ig-lista")!;
    expect(container.querySelectorAll("ul.home-pi-ig-lista")).toHaveLength(1);
    expect(botao.getAttribute("type")).toBe("button");
    expect(botao.getAttribute("aria-controls")).toBe(lista.id);
    expect(lista.id).not.toBe("");
    expect(botao.getAttribute("aria-expanded")).toBe("false");
    expect(lista.getAttribute("data-expandida")).toBe("false");
    fireEvent.click(botao);
    expect(botao.getAttribute("aria-expanded")).toBe("true");
    expect(lista.getAttribute("data-expandida")).toBe("true");
    fireEvent.click(botao);
    expect(botao.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelectorAll("[data-ig]")).toHaveLength(11);
  });

  it("cada minicartão tem ícone válido do mapa, oculto para leitores de tela, e nenhuma <img>", () => {
    const { container } = render(<IndicacoesGeograficasSection />);
    const itens = [...container.querySelectorAll("[data-ig]")];
    expect(itens).toHaveLength(11);
    for (const item of itens) {
      const visual = item.querySelector(".home-pi-ig-visual")!;
      const chave = visual.getAttribute("data-icone-ig")!;
      expect(Object.keys(ICONES_IG)).toContain(chave);
      const svg = visual.querySelector("svg")!;
      expect(svg).toBeTruthy();
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      expect(svg.getAttribute("focusable")).toBe("false");
      expect(textoDe(item.querySelector(".home-pi-ig-produto"))).not.toBe("");
    }
    expect(container.querySelector("#indicacoes-geograficas img")).toBeNull();
    expect(container.querySelector(".home-pi-ig-credito")).toBeNull();
  });

  it("imagem preenchida com alt e crédito substitui o ícone; sem alt ou crédito, mantém o ícone", () => {
    const base = INDICACOES_GEOGRAFICAS_ES[0]!;
    const { container } = render(
      <IndicacoesGeograficasSection
        indicacoes={[
          { ...base, imagem: { src: "/igs/goiabeiras.jpg", alt: "Panela de barro de Goiabeiras", credito: "Acervo local" } },
          { ...INDICACOES_GEOGRAFICAS_ES[1]!, imagem: { src: "/igs/marmore.jpg", alt: "", credito: "Acervo" } },
          { ...INDICACOES_GEOGRAFICAS_ES[2]!, imagem: { src: "/igs/cacau.jpg", alt: "Cacau", credito: " " } },
        ]}
      />,
    );
    const imagens = container.querySelectorAll("img");
    expect(imagens).toHaveLength(1);
    expect(imagens[0]!.getAttribute("src")).toBe("/igs/goiabeiras.jpg");
    expect(imagens[0]!.getAttribute("alt")).toBe("Panela de barro de Goiabeiras");
    const comImagem = container.querySelector('[data-ig="Goiabeiras — Panelas de barro"]')!;
    expect(textoDe(comImagem.querySelector(".home-pi-ig-credito"))).toBe("Imagem: Acervo local");
    expect(comImagem.querySelector("svg")).toBeNull();
    expect(container.querySelector('[data-ig="Cachoeiro de Itapemirim — Mármore"] [data-icone-ig="pedra"] svg')).toBeTruthy();
    expect(container.querySelector('[data-ig="Linhares — Cacau em amêndoas"] [data-icone-ig="planta"] svg')).toBeTruthy();
  });

  it("selo de fonte presente e sem link quando a url está vazia", () => {
    const { container } = render(<IndicacoesGeograficasSection />);
    const selo = container.querySelector(".home-pi-source")!;
    expect(textoDe(selo)).toBe(`Fonte: ${FONTE_RADAR_PI.texto}`);
    const cartao = screen.getByRole("article", { name: "Indicações Geográficas Registradas" });
    expect(cartao.contains(selo)).toBe(true);
    expect(selo.closest("footer.home-pi-ig-rodape")).toBeTruthy();
    expect(selo.querySelector("a")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector('a[href="#"]')).toBeNull();
  });

  it("com url preenchida, a fonte vira link externo seguro com aviso de nova aba", () => {
    const { container } = render(<IndicacoesGeograficasSection fonte={{ texto: "INPI — teste", url: "https://www.gov.br/inpi" }} />);
    const link = container.querySelector(".home-pi-source a")!;
    expect(link.getAttribute("href")).toBe("https://www.gov.br/inpi");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(textoDe(link)).toContain("(abre em nova aba)");
  });

  it("não usa palavras de tendência nem de classificação", () => {
    const { container } = render(<IndicacoesGeograficasSection />);
    expect(container.textContent).not.toMatch(/crescimento|líder|ranking/i);
  });

  it("na home, a seção das IGs fica entre territórios e ecossistema, sem números do Radar", () => {
    const { container } = render(<HomeSections territorialSection={<section id="territorios" />} />);
    expect(screen.queryByText("Potencialidades Regionais")).toBeNull();
    expect(container.querySelector("#potencialidades")).toBeNull();
    expect(container.querySelector("#propriedade-intelectual")).toBeNull();
    const secoes = [...container.querySelectorAll("section[id]")].map((s) => s.id);
    expect(secoes.indexOf("indicacoes-geograficas")).toBe(secoes.indexOf("territorios") + 1);
    expect(secoes.indexOf("ecossistema")).toBe(secoes.indexOf("indicacoes-geograficas") + 1);
    expect(screen.getAllByRole("heading", { name: "Indicações Geográficas Registradas" })).toHaveLength(1);
    const secaoIG = container.querySelector("#indicacoes-geograficas")!;
    expect(secaoIG).toBeTruthy();
    for (const numero of ["519", "707", "68.492", "697"]) expect(container.textContent).not.toContain(numero);
  });
});
