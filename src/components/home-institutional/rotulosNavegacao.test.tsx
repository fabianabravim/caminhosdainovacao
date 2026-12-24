import type { ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
}));
vi.mock("./MediaSection", () => ({ MediaSection: () => <section id="na-midia" /> }));

import { HomeHeader } from "./HomeHeader";
import { HomeSections } from "./HomeSections";
import { SiteLayout } from "@/components/SiteLayout";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

afterEach(cleanup);

const rotulos = (nav: HTMLElement, hidden = false) =>
  within(nav)
    .getAllByRole("link", { hidden })
    .map((link) => [link.textContent?.trim(), link.getAttribute("href")]);

describe("rótulos de navegação pública: 'A ROTA' e 'Guia do Conector'", () => {
  it("cabeçalho da home (desktop e móvel) mantém a ordem, com os novos rótulos e os mesmos destinos", () => {
    render(<HomeHeader />);
    const esperado = [
      ["Início", "#inicio"],
      ["Sobre o Projeto", "#sobre"],
      ["A ROTA", "#jornada"],
      ["Territórios", "#territorios"],
      ["Ecossistema", "#ecossistema"],
      ["Guia do Conector", "/rota-da-inovacao"],
      ["Entrar na ROTA", "/entrar"],
    ];
    expect(rotulos(screen.getByRole("navigation", { name: "Navegação principal" }))).toEqual(esperado);
    const movel = document.getElementById("home-mobile-menu")!;
    expect(movel.hasAttribute("hidden")).toBe(true);
    expect(rotulos(movel, true)).toEqual(esperado);
    expect(document.body.textContent).not.toMatch(/Nossa ROTA/);
    expect(screen.queryByRole("link", { name: "ROTA da Inovação" })).toBeNull();
  });

  it("cabeçalho público padrão (SiteLayout) usa 'Guia do Conector' para /rota-da-inovacao", () => {
    render(<SiteLayout>conteúdo</SiteLayout>);
    const links = screen.getAllByRole("link", { name: "Guia do Conector" });
    expect(links.length).toBeGreaterThanOrEqual(1);
    for (const link of links) expect(link.getAttribute("href")).toBe("/rota-da-inovacao");
    expect(screen.queryByRole("link", { name: "ROTA da Inovação" })).toBeNull();
  });

  it("seção #jornada tem só o botão 'Entrar na ROTA' do topo, sem 'Uma jornada coletiva' nem link para o guia", () => {
    const { container } = render(<HomeSections territorialSection={<section id="territorios" />} />);
    const jornada = container.querySelector<HTMLElement>("#jornada")!;
    const entrar = within(jornada).getAllByRole("link", { name: /Entrar na ROTA/ });
    expect(entrar).toHaveLength(1);
    expect(entrar[0]!.getAttribute("href")).toBe("/entrar");
    // É o botão do topo: vem antes dos quatro passos.
    const primeiroPasso = jornada.querySelector(".home-rota-movement")!;
    expect(entrar[0]!.compareDocumentPosition(primeiroPasso) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(jornada.querySelectorAll(".home-rota-movement")).toHaveLength(4);
    expect(within(jornada).getAllByRole("link")).toHaveLength(1);
    expect(within(jornada).queryByRole("link", { name: /guia/i })).toBeNull();
    expect(jornada.textContent).not.toMatch(/Uma jornada coletiva/i);
    // Títulos e textos de conteúdo da seção continuam com o nome "ROTA da Inovação".
    expect(within(jornada).getByRole("img", { name: "ROTA da Inovação" })).toBeTruthy();
  });
});

describe("âncora #ecossistema (antiga #conectores)", () => {
  it("a seção 'Onde a Inovação Acontece?' usa o id único 'ecossistema', mantendo título e rótulo", () => {
    const { container } = render(<HomeSections territorialSection={<section id="territorios" />} />);
    expect(container.querySelectorAll("#ecossistema")).toHaveLength(1);
    expect(container.querySelector("#conectores")).toBeNull();
    const secao = container.querySelector<HTMLElement>("#ecossistema")!;
    expect(secao.tagName).toBe("SECTION");
    expect(within(secao).getByRole("heading", { level: 2, name: "Onde a Inovação Acontece?" })).toBeTruthy();
    expect(within(secao).getByText("Ecossistema capixaba")).toBeTruthy();
    const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("o recuo de rolagem do CSS e a lista de rolagem da home cobrem #ecossistema, sem #conectores", () => {
    const css = readFileSync(resolve(process.cwd(), "src/components/home-institutional/home.css"), "utf8");
    expect(css).toMatch(/:is\([^)]*#ecossistema[^)]*\)\s*\{\s*scroll-margin-top/);
    expect(css).not.toContain("#conectores");
    const rota = readFileSync(resolve(process.cwd(), "src/routes/index.tsx"), "utf8");
    expect(rota).toMatch(/\[[^\]]*"ecossistema"[^\]]*\]\.includes\(sectionId\)/);
    expect(rota).not.toContain("conectores");
  });
});
