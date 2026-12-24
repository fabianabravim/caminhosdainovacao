import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
    activeOptions: _activeOptions,
    ...props
  }: {
    to: string;
    params?: Record<string, string>;
    children: ReactNode;
    activeOptions?: unknown;
  } & Record<string, unknown>) => {
    const href = Object.entries(params ?? {}).reduce((url, [chave, valor]) => url.replace(`$${chave}`, valor), to);
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  },
}));
vi.mock("@/components/AppShell", () => ({
  AppShell: ({ titulo, subtitulo, children }: { titulo: string; subtitulo?: ReactNode; children: ReactNode }) => (
    <div>
      <header>
        <h1>{titulo}</h1>
        <p>{subtitulo}</p>
      </header>
      <main>{children}</main>
    </div>
  ),
}));

import { PaginaArtigoWiki, PaginaInicialWiki, PaginaSecaoWiki } from "./PaginasWiki";

afterEach(cleanup);

const semAncoraVazia = () => {
  expect(document.querySelectorAll('a[href="#"], a:not([href])')).toHaveLength(0);
};
const niveisTitulos = () => [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => Number(h.tagName[1]));
const semPularNivel = () => {
  const niveis = niveisTitulos();
  expect(niveis[0]).toBe(1);
  for (let i = 1; i < niveis.length; i += 1) expect(niveis[i]! - niveis[i - 1]!).toBeLessThanOrEqual(1);
};

describe("/wiki", () => {
  it("mostra busca e os cartões das quatro seções, na ordem, com o selo 'Em breve' na última", () => {
    render(<PaginaInicialWiki />);
    expect(screen.getByRole("heading", { level: 1, name: "Wiki da Inovação" })).toBeTruthy();
    expect(screen.getByRole("search")).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "Termo de busca" })).toBeTruthy();
    const cartoes = [...document.querySelectorAll("[data-secao-wiki]")];
    expect(cartoes.map((c) => within(c as HTMLElement).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Conceitos de inovação",
      "Metodologia ROTA",
      "Materiais de referência",
      "Conhecimento colaborativo",
    ]);
    expect(within(cartoes[0] as HTMLElement).getByRole("link").getAttribute("href")).toBe("/wiki/conceitos-de-inovacao");
    expect(within(cartoes[3] as HTMLElement).getByText("Em breve")).toBeTruthy();
    expect(within(cartoes[1] as HTMLElement).getByText("2 artigos")).toBeTruthy();
    semAncoraVazia();
    semPularNivel();
  });

  it("busca sem acento mostra título, seção e trecho, com link para o artigo", async () => {
    render(<PaginaInicialWiki />);
    await userEvent.setup().type(screen.getByRole("searchbox", { name: "Termo de busca" }), "SAO MATEUS");
    const resultados = screen.getByRole("list", { name: "Resultados da busca" });
    const itens = within(resultados).getAllByRole("listitem");
    expect(itens).toHaveLength(1);
    const link = within(itens[0]!).getByRole("link");
    expect(link.textContent).toBe("Radar Tecnológico do INPI: propriedade industrial no Espírito Santo (julho de 2026)");
    expect(link.getAttribute("href")).toBe("/wiki/materiais-de-referencia/radar-tecnologico-inpi-2026");
    expect(itens[0]!.textContent).toContain("Materiais de referência");
    expect(itens[0]!.textContent).toContain("São Mateus");
    expect(document.querySelector("[data-resumo-busca]")!.textContent).toBe('1 resultado para "SAO MATEUS".');
  });

  it("busca sem resultado avisa e não lista nada", async () => {
    render(<PaginaInicialWiki />);
    await userEvent.setup().type(screen.getByRole("searchbox", { name: "Termo de busca" }), "zzzz");
    expect(screen.queryByRole("list", { name: "Resultados da busca" })).toBeNull();
    expect(document.querySelector("[data-resumo-busca]")!.textContent).toBe('Nenhum resultado para "zzzz".');
  });

  it("menu lateral: seções e artigos, recolhível no celular (aria-expanded) e 'Início da Wiki' marcado como atual", async () => {
    render(<PaginaInicialWiki />);
    const menu = screen.getByRole("navigation", { name: "Seções da Wiki" });
    const botao = within(menu).getByRole("button", { name: "Seções da Wiki" });
    const lista = menu.querySelector("[data-menu-wiki]")!;
    expect(botao.getAttribute("aria-expanded")).toBe("false");
    expect(botao.getAttribute("aria-controls")).toBe(lista.id);
    expect(lista.className).toMatch(/(^|\s)hidden(\s|$)/);
    expect(lista.className).toContain("lg:block");
    await userEvent.setup().click(botao);
    expect(botao.getAttribute("aria-expanded")).toBe("true");
    expect(lista.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    const links = within(lista as HTMLElement).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/wiki",
      "/wiki/conceitos-de-inovacao",
      "/wiki/conceitos-de-inovacao/o-que-e-inovacao",
      "/wiki/metodologia-rota",
      "/wiki/metodologia-rota/quatro-movimentos-do-conector",
      "/wiki/metodologia-rota/nucleo-territorial-e-conector",
      "/wiki/materiais-de-referencia",
      "/wiki/materiais-de-referencia/radar-tecnologico-inpi-2026",
      "/wiki/conhecimento-colaborativo",
    ]);
    expect(links.filter((l) => l.getAttribute("aria-current") === "page").map((l) => l.textContent)).toEqual(["Início da Wiki"]);
    for (const l of links) expect(l.className).toContain("min-h-11");
  });
});

describe("/wiki/$secao", () => {
  it("lista os artigos da seção com resumo e data, trilha e aria-current", () => {
    render(<PaginaSecaoWiki secaoId="metodologia-rota" />);
    expect(screen.getByRole("heading", { level: 2, name: "Metodologia ROTA" })).toBeTruthy();
    const artigos = [...document.querySelectorAll("[data-artigo-wiki]")];
    expect(artigos.map((a) => (a as HTMLElement).dataset["artigoWiki"])).toEqual(["quatro-movimentos-do-conector", "nucleo-territorial-e-conector"]);
    expect(artigos[0]!.textContent).toContain("Última atualização: 21/12/2026");
    const trilha = screen.getByRole("navigation", { name: "Trilha de navegação" });
    expect(within(trilha).getByRole("link", { name: "Wiki da Inovação" }).getAttribute("href")).toBe("/wiki");
    expect(within(trilha).getByText("Metodologia ROTA").getAttribute("aria-current")).toBe("page");
    const menu = screen.getByRole("navigation", { name: "Seções da Wiki" });
    expect(within(menu).getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page").map((l) => l.textContent)).toEqual(["Metodologia ROTA"]);
    semAncoraVazia();
    semPularNivel();
  });

  it("seção em breve mostra o aviso e nenhum artigo", () => {
    render(<PaginaSecaoWiki secaoId="conhecimento-colaborativo" />);
    const aviso = document.querySelector("[data-aviso-em-breve]")!;
    expect(aviso.textContent).toContain("Em breve");
    expect(aviso.textContent).toContain("Em breve, esta seção será um espaço de contribuições dos Conectores.");
    expect(document.querySelectorAll("[data-artigo-wiki]")).toHaveLength(0);
  });

  it.each(["inexistente", "Metodologia-ROTA", "../admin", ""])("seção %j leva ao 'não encontrado' com link para /wiki", (secaoId) => {
    render(<PaginaSecaoWiki secaoId={secaoId} />);
    const aviso = document.querySelector("[data-wiki-nao-encontrado]") as HTMLElement;
    expect(within(aviso).getByRole("heading", { level: 2, name: "Conteúdo não encontrado" })).toBeTruthy();
    expect(within(aviso).getByRole("link", { name: "Voltar para a Wiki" }).getAttribute("href")).toBe("/wiki");
    semAncoraVazia();
  });
});

describe("/wiki/$secao/$artigo", () => {
  it("mostra o artigo com h2, data, subtítulos em h3, trilha completa e Anterior/Próximo", () => {
    render(<PaginaArtigoWiki secaoId="metodologia-rota" artigoId="quatro-movimentos-do-conector" />);
    const artigo = screen.getByRole("article");
    expect(within(artigo).getByRole("heading", { level: 2 }).textContent).toBe("Os quatro movimentos do Conector");
    expect(document.querySelector("[data-atualizado-em]")!.textContent).toBe("Última atualização: 21/12/2026");
    expect(within(artigo).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Reconhecer", "Ouvir", "Traduzir", "Articular"]);
    const trilha = screen.getByRole("navigation", { name: "Trilha de navegação" });
    expect(within(trilha).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/wiki", "/wiki/metodologia-rota"]);
    const entre = screen.getByRole("navigation", { name: "Navegação entre artigos" });
    const links = within(entre).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]!.textContent).toContain("Próximo");
    expect(links[0]!.getAttribute("href")).toBe("/wiki/metodologia-rota/nucleo-territorial-e-conector");
    const menu = screen.getByRole("navigation", { name: "Seções da Wiki" });
    expect(within(menu).getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page").map((l) => l.textContent)).toEqual([
      "Os quatro movimentos do Conector",
    ]);
    semAncoraVazia();
    semPularNivel();
  });

  it("segundo artigo da seção tem só 'Anterior'", () => {
    render(<PaginaArtigoWiki secaoId="metodologia-rota" artigoId="nucleo-territorial-e-conector" />);
    const links = within(screen.getByRole("navigation", { name: "Navegação entre artigos" })).getAllByRole("link");
    expect(links.map((l) => [l.textContent?.includes("Anterior"), l.getAttribute("href")])).toEqual([
      [true, "/wiki/metodologia-rota/quatro-movimentos-do-conector"],
    ]);
  });

  it("artigo do Radar mostra a fonte sem link (não há url configurada) e as 11 IGs", () => {
    render(<PaginaArtigoWiki secaoId="materiais-de-referencia" artigoId="radar-tecnologico-inpi-2026" />);
    const fonte = document.querySelector("[data-bloco-link]")!;
    expect(fonte.textContent).toContain("Fonte:");
    expect(fonte.querySelector("a")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Navegação entre artigos" })).toBeNull();
    const artigo = screen.getByRole("article");
    const listas = within(artigo).getAllByRole("list");
    expect(within(listas.at(-1)!).getAllByRole("listitem")).toHaveLength(11);
  });

  it.each([
    ["metodologia-rota", "o-que-e-inovacao"],
    ["conceitos-de-inovacao", "inexistente"],
    ["inexistente", "o-que-e-inovacao"],
    ["conhecimento-colaborativo", "qualquer"],
  ])("%s/%s leva ao 'não encontrado'", (secaoId, artigoId) => {
    render(<PaginaArtigoWiki secaoId={secaoId} artigoId={artigoId} />);
    expect(screen.getByRole("heading", { level: 2, name: "Conteúdo não encontrado" })).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
  });
});

describe("a Wiki não aparece nas páginas públicas", () => {
  it("home pública, cabeçalho/rodapé públicos e /rota-da-inovacao não apontam para /wiki", () => {
    for (const arquivo of [
      "src/routes/index.tsx",
      "src/routes/rota-da-inovacao.tsx",
      "src/components/SiteLayout.tsx",
      "src/components/InstitutionalFooter.tsx",
      "src/components/home-institutional/HomeHeader.tsx",
      "src/components/home-institutional/HomeSections.tsx",
    ]) {
      expect(readFileSync(resolve(process.cwd(), arquivo), "utf8"), arquivo).not.toMatch(/["'`]\/wiki/);
    }
  });

  it("as rotas da Wiki ficam dentro de _authenticated (exigem login)", () => {
    for (const arquivo of ["wiki.index.tsx", "wiki.$secao.index.tsx", "wiki.$secao.$artigo.tsx"]) {
      const fonte = readFileSync(resolve(process.cwd(), "src/routes/_authenticated", arquivo), "utf8");
      expect(fonte).toMatch(/createFileRoute\("\/_authenticated\/wiki\//);
    }
  });
});
