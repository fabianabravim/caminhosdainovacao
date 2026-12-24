import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, within } from "@testing-library/react";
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

import { HomeSections } from "./HomeSections";

afterEach(cleanup);

const ATORES = [
  "Universidades",
  "Empresas",
  "Startups",
  "Governos",
  "Ensino e pesquisa",
  "Ambientes de inovação",
  "Empreendedores",
  "Comunidades",
];

function secao() {
  const { container } = render(<HomeSections territorialSection={<section id="territorios" />} />);
  return container.querySelector<HTMLElement>("section#ecossistema")!;
}

describe("seção 'Onde a Inovação Acontece?' (#ecossistema) condensada", () => {
  it("mantém rótulo, título e texto, na ordem título → texto → atores → fotos", () => {
    const s = secao();
    expect(s).toBeTruthy();
    expect(within(s).getByText("Ecossistema capixaba")).toBeTruthy();
    const titulo = within(s).getByRole("heading", { level: 2, name: "Onde a Inovação Acontece?" });
    const texto = within(s).getByText(/A inovação surge quando diferentes atores/);
    const lista = within(s).getByRole("list", { name: "Atores do ecossistema de inovação capixaba" });
    const fotos = within(s).getAllByRole("img");
    const segue = (a: Node, b: Node) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(segue(titulo, texto)).toBe(true);
    expect(segue(texto, lista)).toBe(true);
    expect(segue(lista, fotos[0]!)).toBe(true);
  });

  it("os 8 atores ficam numa ul rotulada, na mesma ordem, como etiquetas com ícone decorativo", () => {
    const s = secao();
    const lista = within(s).getByRole("list", { name: "Atores do ecossistema de inovação capixaba" });
    expect(lista.tagName).toBe("UL");
    const itens = within(lista).getAllByRole("listitem");
    expect(itens.map((li) => li.textContent?.trim())).toEqual(ATORES);
    for (const li of itens) {
      expect(li.className).toBe("home-ecossistema-ator");
      expect(li.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("mantém as duas fotos com alt, carregamento preguiçoso e dimensões para não deslocar o layout", () => {
    const s = secao();
    const fotos = within(s).getAllByRole("img");
    expect(fotos.map((img) => img.getAttribute("alt"))).toEqual([
      "Paisagem do território capixaba",
      "Cidade e território no Espírito Santo",
    ]);
    for (const img of fotos) {
      expect(img.getAttribute("loading")).toBe("lazy");
      expect(img.getAttribute("decoding")).toBe("async");
      expect(img.getAttribute("width")).toBe("1200");
      expect(img.getAttribute("height")).toBe("800");
      expect(img.closest(".home-photo-frame")).toBeTruthy();
    }
  });

  it("não tem links nem botões", () => {
    const s = secao();
    expect(s.querySelectorAll("a, button")).toHaveLength(0);
  });

  it("CSS: etiquetas quebram linha, fotos baixas com proporção fixa e 2 colunas a partir de 768px", () => {
    const css = readFileSync(resolve(process.cwd(), "src/components/home-institutional/home.css"), "utf8").replace(/\r\n/g, "\n");
    const bloco = (seletor: string, texto = css) => {
      const i = texto.indexOf(`${seletor} {`);
      expect(i, seletor).toBeGreaterThanOrEqual(0);
      return texto.slice(i, texto.indexOf("}", i));
    };
    const atores = bloco(".home-ecossistema-atores");
    expect(atores).toContain("display: flex");
    expect(atores).toContain("flex-wrap: wrap");
    expect(bloco(".home-ecossistema-ator")).toContain("max-width: 100%");
    const frame = bloco(".home-photo-frame");
    expect(frame).toContain("aspect-ratio: 16 / 9");
    expect(frame).toContain("max-height: 180px");
    const md = css.slice(css.indexOf("@media (min-width: 768px) {\n  .home-institutional .home-territory-photos"));
    expect(bloco(".home-territory-photos", md)).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(bloco(".home-photo-frame", md)).toContain("max-height: 260px");
    expect(css).not.toContain(".home-photo-frame + .home-photo-frame");
  });
});
