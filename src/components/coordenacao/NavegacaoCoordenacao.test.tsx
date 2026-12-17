import { fireEvent, render, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, hash, search, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; hash?: string; search?: Record<string, string>; children: ReactNode }) => {
    const query = search ? `?${new URLSearchParams(search).toString()}` : "";
    return <a href={`${to}${query}${hash ? `#${hash}` : ""}`} {...props}>{children}</a>;
  },
}));

import { NavegacaoLateralCoordenacao, NavegacaoMovelCoordenacao, TrilhaNavegacaoCoordenacao } from "@/components/coordenacao/NavegacaoCoordenacao";
import { ITENS_MENU_COORDENACAO } from "@/data/navegacaoCoordenacao";

describe("navegação da Coordenação", () => {
  it("renderiza breadcrumb legível, acessível e com link de toque adequado", () => {
    render(<TrilhaNavegacaoCoordenacao itemId="central-aprovacoes" />);
    const trilha = screen.getByRole("navigation", { name: "Trilha de navegação" });
    expect(trilha.className).toContain("text-sm");
    expect(trilha.className).toContain("hidden");
    expect(trilha.className).toContain("md:flex");
    expect(trilha.className).toContain("leading-5");
    expect(within(trilha).getByText("/").getAttribute("aria-hidden")).toBe("true");
    const link = within(trilha).getByRole("link", { name: "Painel da Coordenação" });
    expect(link.className).toContain("min-h-11");
    expect(link.className).toContain("focus-visible:outline");
    expect(within(trilha).getByText("Central de aprovações").getAttribute("aria-current")).toBe("page");
  });

  it("apresenta na Central de aprovações o total da fila", () => {
    render(<NavegacaoLateralCoordenacao totalPendencias={7} itemAtivo="visao-geral" />);
    const navegacao = screen.getAllByRole("navigation", { name: "Navegação da Coordenação" }).at(-1)!;
    const link = within(navegacao).getByRole("link", { name: /Central de aprovações/ });
    expect(link.getAttribute("href")).toBe("/admin-mapeamentos");
    expect(link.textContent).toContain("7");
    expect(screen.getAllByTestId("contador-aprovacoes-menu").at(-1)?.getAttribute("aria-label")).toBe("7 registros aguardando análise");
  });

  it("renderiza os itens do catálogo no menu desktop e desabilita Relatórios sem href", () => {
    render(<NavegacaoLateralCoordenacao totalPendencias={null} itemAtivo="visao-geral" />);
    const navegacao = screen.getAllByRole("navigation", { name: "Navegação da Coordenação" }).at(-1)!;
    for (const item of ITENS_MENU_COORDENACAO.filter(({ destino }) => destino)) {
      const link = within(navegacao).getByText(item.rotulo).closest("a");
      expect(link).not.toBeNull();
      expect(link?.getAttribute("href")).toBe(item.destino);
    }
    const disabled = within(navegacao).getByText("Indicadores e relatórios").closest("[aria-disabled='true']");
    expect(disabled?.getAttribute("aria-disabled")).toBe("true");
    expect(disabled?.querySelector("a")).toBeNull();
    expect(disabled?.textContent).toContain("em breve");
  });

  it("mostra quatro atalhos mobile e abre a gaveta com todos os itens", () => {
    render(<NavegacaoMovelCoordenacao totalPendencias={3} itemAtivo="visao-geral" />);
    expect(screen.getByRole("button", { name: "Menu" })).toBeTruthy();
    const inferior = screen.getByRole("navigation", { name: "Atalhos do painel da Coordenação" });
    expect(within(inferior).getAllByRole("link")).toHaveLength(4);
    expect(within(inferior).getByRole("link", { name: /Visão geral/ })).toBeTruthy();
    expect(within(inferior).getByRole("link", { name: /Núcleos/ })).toBeTruthy();
    expect(within(inferior).getByRole("link", { name: /Aprovações/ }).textContent).toContain("3");
    expect(within(inferior).getByRole("link", { name: /Conectores/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const gaveta = screen.getAllByRole("navigation", { name: "Navegação da Coordenação" }).at(-1)!;
    expect(within(gaveta).getAllByRole("link")).toHaveLength(11);
    expect(within(gaveta).getByText("Indicadores e relatórios").closest("[aria-disabled='true']")?.getAttribute("aria-disabled")).toBe("true");
  });

  it("marca o contador como parcial quando uma fonte da Central falha", () => {
    render(<NavegacaoLateralCoordenacao totalPendencias={4} parcial itemAtivo="visao-geral" />);
    const contadorParcial = screen.getAllByTestId("contador-aprovacoes-menu").find((item) => item.textContent?.includes("4*"));
    expect(contadorParcial?.textContent).toContain("4*");
    expect(contadorParcial?.getAttribute("aria-label")).toContain("contagem parcial");
  });
});
