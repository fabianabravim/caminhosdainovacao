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
import { COMO_FUNCIONA_ROTA } from "./comoFuncionaRota";

afterEach(cleanup);

const PONTOS = [
  ["Quem participa?", "Os Conectores, pessoas que atuam nos Núcleos Territoriais do Espírito Santo."],
  ["O que fazem?", "Percorrem os quatro movimentos da ROTA: Reconhecer, Ouvir, Traduzir e Articular."],
  [
    "Onde registram?",
    "Ao entrar na plataforma, cada Conector cadastra suas atividades como missões, e os registros aprovados pela Coordenação alimentam os resultados do seu Núcleo Territorial.",
  ],
];

function jornada() {
  const { container } = render(<HomeSections territorialSection={<section id="territorios" />} />);
  return container.querySelector<HTMLElement>("section#jornada")!;
}
const segue = (a: Node, b: Node) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe("seção 'A ROTA' (#jornada): Como funciona a ROTA?", () => {
  it("o texto vem de uma constante única com o título e os três pontos", () => {
    expect(COMO_FUNCIONA_ROTA.titulo).toBe("Como funciona a ROTA?");
    expect(COMO_FUNCIONA_ROTA.pontos.map((p) => [p.termo, p.texto])).toEqual(PONTOS);
  });

  it("tem um único h2, 'Como funciona a ROTA?', que rotula a seção; os passos seguem em h3", () => {
    const s = jornada();
    expect(s.id).toBe("jornada");
    const h2 = within(s).getAllByRole("heading", { level: 2 });
    expect(h2).toHaveLength(1);
    expect(h2[0]!.textContent).toBe("Como funciona a ROTA?");
    expect(s.getAttribute("aria-labelledby")).toBe(h2[0]!.id);
    expect(within(s).queryByRole("heading", { level: 1 })).toBeNull();
    expect(within(s).getAllByRole("heading", { level: 3 })).toHaveLength(4);
    expect(within(s).getByRole("img", { name: "ROTA da Inovação" }).closest("h2")).toBeNull();
  });

  it("mostra os três pontos como dl (dt seguido do dd), com o texto exato", () => {
    const dl = jornada().querySelector("dl[data-rota-pontos]")!;
    expect([...dl.children].map((item) => [...item.children].map((f) => [f.tagName, f.textContent]))).toEqual(
      PONTOS.map(([termo, texto]) => [
        ["DT", termo],
        ["DD", texto],
      ]),
    );
  });

  it("ordem de leitura: logo → título → parágrafo → pontos → botão → lema → quatro passos", () => {
    const s = jornada();
    const logo = within(s).getByRole("img", { name: "ROTA da Inovação" });
    const titulo = within(s).getByRole("heading", { level: 2 });
    const paragrafo = within(s).getByText(/^Entre na Jornada da Inovação Capixaba/);
    const pontos = s.querySelector("dl[data-rota-pontos]")!;
    const entrar = within(s).getAllByRole("link", { name: /Entrar na ROTA/ });
    const lema = within(s).getByText("Reconhecer. Ouvir. Traduzir. Articular.");
    const passos = within(s).getAllByRole("heading", { level: 3 });
    expect(entrar).toHaveLength(1);
    expect(entrar[0]!.getAttribute("href")).toBe("/entrar");
    const ordem = [logo, titulo, paragrafo, pontos, entrar[0]!, lema, passos[0]!];
    for (let i = 1; i < ordem.length; i += 1) expect(segue(ordem[i - 1]!, ordem[i]!)).toBe(true);
    expect(s.querySelectorAll('a[href="#"]')).toHaveLength(0);
  });

  it("tipografia igual à de #sobre/#ecossistema: eyebrow, h2, parágrafo e pontos usam as mesmas classes", () => {
    const { container } = render(<HomeSections territorialSection={<section id="territorios" />} />);
    const sobre = container.querySelector<HTMLElement>("#sobre")!;
    const s = container.querySelector<HTMLElement>("#jornada")!;
    const eyebrow = (secao: HTMLElement) => within(secao).getByText("Caminhos da Inovação", { selector: "p" }).className;
    expect(eyebrow(s)).toBe(eyebrow(sobre));
    const h2 = within(s).getByRole("heading", { level: 2 });
    const tipografia = (classes: string) =>
      classes.split(/\s+/).filter((c) => /^(font-|text-(5xl|6xl|xs|sm|base|lg|xl)|sm:text-|leading-)/.test(c)).sort();
    // Mesma família, peso e cor dos h2 de abertura; tamanho próprio (menor) via .home-rota-titulo.
    expect(tipografia(h2.className)).toEqual(["font-brand-condensed", "font-semibold"]);
    expect(h2.className).toContain("text-foreground");
    expect(h2.className).toContain("home-rota-titulo");
    expect(h2.className).not.toMatch(/text-(5xl|6xl)|leading-/);
    const paragrafo = within(s).getByText(/^Entre na Jornada da Inovação Capixaba/);
    const paragrafoSobre = sobre.querySelector(".home-description")!;
    expect(tipografia(paragrafo.className)).toEqual(tipografia(paragrafoSobre.className));
    expect(paragrafo.className).toContain("text-muted-foreground");
    for (const item of s.querySelectorAll("[data-ponto-rota]")) {
      expect(item.className).toContain("border-t border-primary/15");
      expect(item.querySelector("dt")!.className).toContain("text-base font-semibold");
      expect(item.querySelector("dd")!.className).toContain("text-base leading-relaxed text-muted-foreground");
    }
  });

  it("CSS: sem estilos próprios de tipografia; parágrafo alinhado como #sobre; layout em áreas no desktop", () => {
    const css = readFileSync(resolve(process.cwd(), "src/components/home-institutional/home.css"), "utf8").replace(/\r\n/g, "\n");
    expect(css).not.toMatch(/home-rota-ponto/);
    const titulo = css.slice(css.indexOf(".home-institutional #jornada .home-rota-titulo {"));
    const regra = titulo.slice(0, titulo.indexOf("}"));
    expect(regra).toContain("font-size: clamp(1.5rem, 1.35rem + 0.75vw, 2rem);");
    expect(regra).toContain("line-height: 1.2;");
    expect(regra).not.toMatch(/font-family|font-weight|color/);
    expect(css).toContain(".home-institutional #jornada .home-rota-titulo + .home-description {\n  margin-top: 16px;");
    expect(css).not.toContain("#jornada .home-rota-copy > .home-description");
    expect(css).toContain(".home-institutional :is(#sobre, #jornada) .home-description {\n  text-align: left;");
    expect(css).toMatch(/@media \(min-width: 768px\) \{\n  \.home-institutional :is\(#sobre, #jornada\) \.home-description \{\n    text-align: justify;/);
    const lg = css.slice(css.indexOf("@media (min-width: 1024px) {\n  .home-institutional #jornada .home-rota-grade"));
    const grade = lg.slice(0, lg.indexOf("}"));
    expect(grade).toContain('"marca texto"');
    expect(grade).toContain('"lema texto"');
    expect(css).toMatch(/:is\([^)]*#jornada[^)]*\)\s*\{\s*scroll-margin-top: 88px/);
  });
});
