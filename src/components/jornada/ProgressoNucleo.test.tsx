import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, contexto } = vi.hoisted(() => ({ rpc: vi.fn(), contexto: { nucleoId: "cariacica" } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({ nucleoId: contexto.nucleoId }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, params, search, children, className }: { to: string; params?: { nucleoId: string }; search?: { aba?: string }; children: ReactNode; className?: string }) => (
    <a href={`${to.replace("$nucleoId", params?.nucleoId ?? "")}${search?.aba ? `?aba=${search.aba}` : ""}`} className={className}>{children}</a>
  ),
}));

import { ProgressoNucleo } from "./ProgressoNucleo";

const linha = (nucleo_id: string, tipo: string, instrumento: string | null, total: number) => ({ nucleo_id, tipo, instrumento, total });
const linhas = [
  linha("cariacica", "ouvir", "gestores_publicos", 1),
  linha("cariacica", "ouvir", "setor_produtivo", 0),
  linha("cariacica", "ouvir", "instituicoes_pesquisa_inovacao", 0),
  linha("cariacica", "ouvir", "inovadores", 0),
  ...["ambientes", "suporte", "oportunidades", "lacunas", "articulacoes"].map((tipo) => linha("cariacica", tipo, null, 0)),
  // Outro Núcleo não pode vazar para o Meu Núcleo.
  linha("serra", "ambientes", null, 7),
];

function renderizar() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  return render(<QueryClientProvider client={queryClient}><ProgressoNucleo /></QueryClientProvider>);
}

const textoDe = (el: Element | null) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";

let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  rpc.mockReset();
  contexto.nucleoId = "cariacica";
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  consoleError.mockRestore();
});

describe("Meu Núcleo — Resultados do Núcleo", () => {
  it("substitui 'Atuação territorial' pelos resultados do próprio Núcleo agrupados pela ROTA", async () => {
    rpc.mockResolvedValue({ data: linhas, error: null });
    const { container } = renderizar();
    await screen.findByTestId("total-aprovados-nucleo");

    expect(screen.queryByText("Atuação territorial")).toBeNull();
    expect(screen.getByRole("heading", { name: "Resultados do Núcleo" })).toBeTruthy();
    expect(screen.getByText("Registros aprovados pela Coordenação")).toBeTruthy();
    expect(screen.getByTestId("total-aprovados-nucleo").textContent).toBe("1");
    expect([...container.querySelectorAll("section[data-grupo-resultado] h3")].map((h) => h.textContent))
      .toEqual(["R — Reconhecer", "O — Ouvir", "T — Traduzir", "A — Articular"]);
    expect(textoDe(container.querySelector('[data-instrumento="gestores_publicos"]'))).toBe("Gestores Públicos1");
    expect(textoDe(container.querySelector('[data-tipo-resultado="ambientes"]'))).toBe("Ambientes de inovação0");
  });

  it("leva ao perfil territorial do Núcleo", async () => {
    rpc.mockResolvedValue({ data: linhas, error: null });
    renderizar();
    const link = await screen.findByRole("link", { name: /Ver perfil territorial/ });
    expect(link.getAttribute("href")).toBe("/territorio/cariacica?aba=resultados");
  });

  it("erro na RPC mostra o aviso discreto sem quebrar a tela", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "detalhe interno" } });
    renderizar();
    const aviso = await screen.findByRole("alert");
    expect(aviso.textContent).not.toContain("detalhe interno");
    expect(screen.getByRole("button", { name: /Tentar novamente/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ver perfil territorial/ })).toBeTruthy();
  });

  it("sem Núcleo vinculado não consulta nem renderiza", () => {
    contexto.nucleoId = "";
    const { container } = renderizar();
    expect(container.textContent).toBe("");
    expect(rpc).not.toHaveBeenCalled();
  });
});
