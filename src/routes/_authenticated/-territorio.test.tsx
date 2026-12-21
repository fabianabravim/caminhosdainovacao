import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { navigateMock, perfilAtual } = vi.hoisted(() => ({ navigateMock: vi.fn(), perfilAtual: { perfil: "CONECTOR" } }));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<typeof import("@tanstack/react-router")>(),
  useNavigate: () => navigateMock,
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/context/MeuNucleoContext", () => ({ MeuNucleoProvider: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({ perfil: perfilAtual }) }));
vi.mock("@/components/AppShell", () => ({
  AppShell: ({ titulo, cabecalhoCoordenacao, voltarSomenteMobile, rotaPaiVoltar, children }: {
    titulo: string; cabecalhoCoordenacao?: boolean; voltarSomenteMobile?: boolean; rotaPaiVoltar?: string; children: ReactNode;
  }) => (
    <div data-testid="shell" data-titulo={titulo} data-coordenacao={String(Boolean(cabecalhoCoordenacao))} data-voltar-mobile={String(Boolean(voltarSomenteMobile))} data-rota-pai={rotaPaiVoltar ?? ""}>
      {children}
    </div>
  ),
}));
vi.mock("@/components/territorio/PerfilTerritorial", () => ({
  PerfilTerritorial: ({ nucleoId, aba, aoSelecionarAba }: { nucleoId: string; aba: string; aoSelecionarAba: (aba: string) => void }) => (
    <div data-testid="perfil" data-nucleo={nucleoId} data-aba={aba}>
      <button type="button" onClick={() => aoSelecionarAba("inovacao")}>Inovação</button>
    </div>
  ),
}));

import { Route, validarBuscaPerfilTerritorial } from "./territorio.$nucleoId";

function renderizar(aba?: unknown) {
  vi.spyOn(Route, "useParams").mockReturnValue({ nucleoId: "cariacica" } as never);
  vi.spyOn(Route, "useSearch").mockReturnValue(validarBuscaPerfilTerritorial(aba === undefined ? {} : { aba }) as never);
  const Componente = Route.options.component!;
  return render(<Componente />);
}

beforeEach(() => {
  navigateMock.mockReset();
  perfilAtual.perfil = "CONECTOR";
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("rota /territorio/$nucleoId", () => {
  it.each([
    [{}, "resultados"],
    [{ aba: "resultados" }, "resultados"],
    [{ aba: "vocacoes" }, "vocacoes"],
    [{ aba: "potencialidades" }, "potencialidades"],
    [{ aba: "inovacao" }, "inovacao"],
    [{ aba: "descobertas" }, "resultados"],
    [{ aba: "visao-geral" }, "resultados"],
    [{ aba: 3 }, "resultados"],
    [{ aba: ["vocacoes"] }, "resultados"],
  ])("lê a aba da URL %j como %s", (busca, esperado) => {
    expect(validarBuscaPerfilTerritorial(busca)).toEqual({ aba: esperado });
  });

  it("abre na aba da URL e grava a nova aba no search param ao trocar", () => {
    renderizar("potencialidades");
    expect(screen.getByTestId("perfil").getAttribute("data-aba")).toBe("potencialidades");
    expect(screen.getByTestId("perfil").getAttribute("data-nucleo")).toBe("cariacica");
    fireEvent.click(screen.getByRole("button", { name: "Inovação" }));
    expect(navigateMock).toHaveBeenCalledWith({ search: { aba: "inovacao" } });
  });

  it("valor inválido na URL cai em Resultados", () => {
    renderizar("qualquer-coisa");
    expect(screen.getByTestId("perfil").getAttribute("data-aba")).toBe("resultados");
  });

  it("Conector mantém o cabeçalho atual, com o título Perfil territorial sem caixa alta", () => {
    renderizar();
    const shell = screen.getByTestId("shell");
    expect(shell.getAttribute("data-titulo")).toBe("Perfil territorial");
    expect(shell.getAttribute("data-coordenacao")).toBe("false");
    expect(shell.getAttribute("data-rota-pai")).toBe("");
    expect(screen.queryByRole("navigation", { name: "Trilha de navegação" })).toBeNull();
  });

  it.each(["COORDENACAO", "ADMINISTRADOR"])("%s usa o cabeçalho de coordenação, com trilha e Voltar para o mapa", (papel) => {
    perfilAtual.perfil = papel;
    renderizar();
    const shell = screen.getByTestId("shell");
    expect(shell.getAttribute("data-titulo")).toBe("Perfil territorial");
    expect(shell.getAttribute("data-coordenacao")).toBe("true");
    expect(shell.getAttribute("data-voltar-mobile")).toBe("true");
    expect(shell.getAttribute("data-rota-pai")).toBe("/mapa");
    const trilha = screen.getByRole("navigation", { name: "Trilha de navegação" });
    expect([...trilha.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Painel da Coordenação", "/coordenacao"],
      ["Mapa dos Núcleos", "/mapa"],
    ]);
    expect(trilha.textContent).toContain("Perfil territorial");
  });
});
