import type { ReactNode } from "react";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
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

import { HomeHeader } from "./HomeHeader";
import { HomeFooter } from "./HomeFooter";

afterEach(cleanup);

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf8");
const links = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole("link")
    .map((a) => [a.textContent?.trim() ?? "", a.getAttribute("href") ?? ""] as const);

describe("rodapé da home alinhado ao menu do cabeçalho", () => {
  it("mantém os 4 itens e destinos, com os rótulos do menu onde o destino é o mesmo", () => {
    render(<HomeFooter />);
    expect(links(screen.getByRole("navigation", { name: "Navegação do rodapé" }))).toEqual([
      ["Sobre o Projeto", "/#sobre"],
      ["O que é inovação?", "/#inovacao"],
      ["Territórios", "/#territorios"],
      ["Na Mídia", "/#na-midia"],
    ]);
    expect(document.body.textContent).not.toMatch(/Mapa da Inovação/);
    expect(screen.getByRole("link", { name: /Instagram/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /YouTube/ })).toBeTruthy();
  });

  it("todo item do rodapé com o mesmo destino de um item do cabeçalho usa o mesmo rótulo", () => {
    render(<HomeHeader />);
    const menu = new Map(
      links(screen.getByRole("navigation", { name: "Navegação principal" })).map(([rotulo, href]) => [
        href.replace(/^\/(?=#)/, ""),
        rotulo,
      ]),
    );
    cleanup();
    render(<HomeFooter />);
    const comuns = links(screen.getByRole("navigation", { name: "Navegação do rodapé" })).filter(([, href]) =>
      menu.has(href.replace(/^\/(?=#)/, "")),
    );
    expect(comuns.map(([, href]) => href)).toEqual(["/#sobre", "/#territorios"]);
    for (const [rotulo, href] of comuns) expect(rotulo).toBe(menu.get(href.replace(/^\/(?=#)/, "")));
  });
});

describe("fonte cartográfica na home pública", () => {
  it("'GEOBASES / IDAF' aparece uma única vez, junto ao mapa da seção Territórios", () => {
    const pasta = "src/components/home-institutional";
    const arquivos = [
      ...readdirSync(resolve(process.cwd(), pasta))
        .filter((nome) => /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome))
        .map((nome) => join(pasta, nome)),
      "src/routes/index.tsx",
      "src/components/SiteLayout.tsx",
      "src/components/InstitutionalFooter.tsx",
    ];
    const ocorrencias = arquivos.flatMap((arquivo) =>
      (ler(arquivo).match(/GEOBASES/g) ?? []).map(() => arquivo.replace(/\\/g, "/")),
    );
    expect(ocorrencias).toEqual(["src/components/home-institutional/TerritoriosSection.tsx"]);
    expect(ler("src/components/home-institutional/TerritoriosSection.tsx")).toContain(
      '<p className="home-territory-source">Fonte cartográfica: GEOBASES / IDAF</p>',
    );
  });
});
