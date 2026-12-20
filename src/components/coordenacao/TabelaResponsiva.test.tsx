import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TabelaResponsiva } from "@/components/coordenacao/TabelaResponsiva";

const colunas = [
  { id: "nome", rotulo: "Núcleo", render: (linha: { id: string; nome: string; conectores: number; pontos: string }) => linha.nome },
  { id: "conectores", rotulo: "Conectores ativos", render: (linha: { id: string; nome: string; conectores: number; pontos: string }) => linha.conectores },
  { id: "pontos", rotulo: "Pontuação", render: (linha: { id: string; nome: string; conectores: number; pontos: string }) => linha.pontos },
];

describe("TabelaResponsiva", () => {
  beforeEach(cleanup);
  it("mantém tabela a partir de 768 px e apresenta todas as colunas no cartão mobile", () => {
    const { getByTestId } = render(<TabelaResponsiva
      rotulo="Núcleos"
      linhas={[{ id: "serra", nome: "Serra e Fundão", conectores: 0, pontos: "—" }]}
      chave={(linha) => linha.id}
      colunas={colunas}
    />);

    const tabela = screen.getByTestId("tabela-responsiva-desktop");
    expect(tabela.className).toContain("hidden");
    expect(tabela.className).toContain("md:block");

    const cartoes = screen.getByTestId("tabela-responsiva-cartoes");
    expect(cartoes.className).toContain("md:hidden");
    const cartao = within(cartoes).getByRole("article");
    expect(cartao.className).toContain("p-4");
    expect(within(cartao).getByRole("heading", { name: "Serra e Fundão" })).toBeTruthy();
    expect(cartao.querySelector("dl")?.className).toContain("grid-cols-2");
    expect(within(cartao).getByText("Conectores ativos")).toBeTruthy();
    expect(within(cartao).getByText("0").className).toContain("text-muted-foreground");
    expect(within(cartao).getByText("Pontuação")).toBeTruthy();
    expect(within(cartao).getByText("—")).toBeTruthy();
  });

  it("torna o cartão inteiro acionável por toque e teclado quando há ação de linha", () => {
    const ativar = vi.fn();
    const { getByTestId } = render(<TabelaResponsiva
      rotulo="Núcleos"
      linhas={[{ id: "serra", nome: "Serra e Fundão", conectores: 2, pontos: "50 pts" }]}
      chave={(linha) => linha.id}
      linhaAriaLabel={(linha) => `Abrir ${linha.nome}`}
      aoAtivarLinha={ativar}
      colunas={colunas}
    />);
    const cartao = within(getByTestId("tabela-responsiva-cartoes")).getByRole("link", { name: "Abrir Serra e Fundão" });
    expect(cartao.className).toContain("focus-visible:outline");
    fireEvent.keyDown(cartao, { key: "Enter" });
    expect(ativar).toHaveBeenCalledWith(expect.objectContaining({ id: "serra" }));
  });
});
