import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { MenuTerritoriosInovacao, NavegacaoJornada } from "@/components/NavegacaoPrincipal";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

afterEach(cleanup);

it("preserva as três seções da Jornada e permite navegar pelo novo menu", async () => {
  const aoSelecionarAba = vi.fn();
  const user = userEvent.setup();
  render(<NavegacaoJornada aba="visao" aoSelecionarAba={aoSelecionarAba} />);

  await user.click(screen.getByRole("button", { name: "Visão geral" }));
  await user.click(screen.getByRole("button", { name: "Atividades" }));
  await user.click(screen.getByRole("button", { name: "Meu Núcleo" }));
  expect(aoSelecionarAba.mock.calls.map(([aba]) => aba)).toEqual(["visao", "atividades", "nucleo"]);

  await user.click(screen.getByRole("button", { name: /Territórios da Inovação/ }));
  expect(screen.getByRole("link", { name: "Mapa e resultados dos Núcleos" }).getAttribute("href")).toBe("/mapa");
  expect(screen.queryByRole("link", { name: "Movimento dos Territórios" })).toBeNull();
});

it.each(["CONECTOR", "COORDENACAO"])("expõe o submenu para o perfil %s", async () => {
  const user = userEvent.setup();
  render(<MenuTerritoriosInovacao />);

  await user.click(screen.getByRole("button", { name: /Territórios da Inovação/ }));
  expect(screen.getByRole("link", { name: "Mapa e resultados dos Núcleos" }).getAttribute("href"))
    .toBe("/mapa");
  expect(screen.queryByRole("link", { name: "Movimento dos Territórios" })).toBeNull();
});

it.each([
  { dispositivo: "desktop", largura: 1440 },
  { dispositivo: "mobile", largura: 375 },
])("mantém o destino do mapa acessível no menu em viewport $largura px", async ({ largura }) => {
  window.innerWidth = largura;
  const user = userEvent.setup();
  render(<NavegacaoJornada aba="visao" aoSelecionarAba={vi.fn()} />);

  const nav = screen.getByRole("navigation", { name: "Seções da Jornada" });
  expect(nav.querySelector("ul")?.className).toContain("overflow-x-auto");
  await user.click(screen.getByRole("button", { name: /Territórios da Inovação/ }));
  expect(screen.getByRole("link", { name: "Mapa e resultados dos Núcleos" }).getAttribute("href")).toBe("/mapa");
  expect(screen.queryByRole("link", { name: "Movimento dos Territórios" })).toBeNull();
});

it("não oferece mais Descobertas nem Movimento dos Territórios e não usa href=\"#\" no menu de Territórios", async () => {
  const user = userEvent.setup();
  render(<MenuTerritoriosInovacao />);

  await user.click(screen.getByRole("button", { name: /Territórios da Inovação/ }));
  expect(screen.queryByRole("link", { name: /Descobertas/ })).toBeNull();
  expect(screen.queryByText("Descobertas")).toBeNull();
  expect(screen.queryByText("Movimento dos Territórios")).toBeNull();
  const links = screen.getAllByRole("link");
  expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Mapa e resultados dos Núcleos", "/mapa"],
  ]);
  expect(document.querySelector('a[href="#"]')).toBeNull();
});

it("mantém o foco por teclado e destaca o submenu sem contorno retangular", async () => {
  const user = userEvent.setup();
  render(<NavegacaoJornada aba="visao" aoSelecionarAba={vi.fn()} />);

  const trigger = screen.getByRole("button", { name: /Territórios da Inovação/ });
  for (let indice = 0; indice < 4; indice += 1) await user.tab();
  expect(document.activeElement).toBe(trigger);
  expect(trigger.className).toContain("text-primary-foreground");
  expect(trigger.className).toContain("focus-visible:ring-0");
  expect(trigger.className).toContain("focus-visible:border-secondary");
  expect(trigger.className).toContain("data-[state=open]:border-secondary");
  expect(trigger.className).not.toContain("border-white");
});
