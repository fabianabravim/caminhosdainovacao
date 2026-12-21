import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { municipiosES } from "@/lib/municipiosES";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, params, search, children }: { to: string; params?: { nucleoId: string }; search?: { aba?: string }; children: ReactNode }) => (
    <a href={`${to.replace("$nucleoId", params?.nucleoId ?? "")}${search?.aba ? `?aba=${search.aba}` : ""}`}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

import { MapaMunicipalES, PainelMunicipio } from "./MapaMunicipalES";

const municipio = (nome: string) => municipiosES.find((m) => m.nome === nome)!;

afterEach(cleanup);

describe("PainelMunicipio", () => {
  it.each([
    ["Fundão", "Serra e Fundão", "serra"],
    ["Viana", "Guarapari e Viana", "viana-fundao-guarapari"],
    ["Cariacica", "Cariacica", "cariacica"],
    ["Dores do Rio Preto", "Caparaó", "caparao"],
  ])("%s mostra o nome real do Núcleo (%s) e o link para os resultados", (nome, nucleo, id) => {
    render(<PainelMunicipio municipio={municipio(nome)} onFechar={vi.fn()} />);
    const painel = screen.getByRole("complementary", { name: `Informações de ${nome}` });
    expect(painel.textContent).toContain(`Núcleo Territorial${nucleo}`);
    const link = screen.getByRole("link", { name: "Ver resultados do Núcleo" });
    expect(link.getAttribute("href")).toBe(`/territorio/${id}?aba=resultados`);
    expect(screen.getAllByText("Dados em construção")).toHaveLength(4);
    expect(painel.querySelector('a[href="#"]')).toBeNull();
  });

  it("no celular fica acima do menu inferior (com safe-area) e fecha por botão de 44px", () => {
    const onFechar = vi.fn();
    render(<PainelMunicipio municipio={municipio("Cariacica")} onFechar={onFechar} />);
    const painel = screen.getByRole("complementary", { name: "Informações de Cariacica" });
    const classes = painel.className.split(/\s+/);
    expect(classes).toContain("bottom-[calc(5.5rem+env(safe-area-inset-bottom))]");
    expect(classes).not.toContain("bottom-0");
    expect(classes).toContain("lg:bottom-6");
    const fechar = screen.getByRole("button", { name: "Fechar informações do município" });
    expect(fechar.className.split(/\s+/)).toEqual(expect.arrayContaining(["h-11", "w-11"]));
    fechar.click();
    expect(onFechar).toHaveBeenCalledTimes(1);
  });

  it("todos os 78 municípios do ES pertencem a um Núcleo do catálogo", () => {
    for (const { nome } of municipiosES) {
      render(<PainelMunicipio municipio={municipio(nome)} onFechar={vi.fn()} />);
      expect(screen.getByRole("link", { name: "Ver resultados do Núcleo" })).toBeTruthy();
      cleanup();
    }
  });
});

describe("/mapa — Resultados dos Núcleos só no modo Núcleos Territoriais", () => {
  const linhas = [{ nucleo_id: "cariacica", tipo: "ouvir", instrumento: "gestores_publicos", total: 1 }];
  const renderizarMapa = () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
    return render(<QueryClientProvider client={queryClient}><MapaMunicipalES /></QueryClientProvider>);
  };
  const secaoResultados = () => screen.queryByRole("region", { name: "Resultados dos Núcleos" });
  const botaoModo = (nome: string) => screen.getByRole("button", { name: nome });

  beforeEach(() => {
    // jsdom não implementa matchMedia (usado pelo mapa dos Núcleos).
    window.matchMedia ??= ((query: string) => ({
      matches: false, media: query, onchange: null, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    rpc.mockReset();
    rpc.mockResolvedValue({ data: linhas, error: null });
  });

  it("em Municípios (modo inicial) a seção não é montada e a RPC não é chamada", () => {
    renderizarMapa();
    expect(botaoModo("Municípios").getAttribute("aria-pressed")).toBe("true");
    expect(secaoResultados()).toBeNull();
    expect(screen.queryByText(/Núcleos em ordem alfabética/)).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("em Núcleos Territoriais mostra título, texto de apoio e os 14 Núcleos", async () => {
    renderizarMapa();
    fireEvent.click(botaoModo("Núcleos Territoriais"));
    expect(secaoResultados()).toBeTruthy();
    expect(screen.getByText("Registros aprovados pela Coordenação. Atualizado a cada acesso. Núcleos em ordem alfabética.")).toBeTruthy();
    const lista = await screen.findByRole("list", { name: "Núcleos em ordem alfabética" });
    expect(lista.querySelectorAll(":scope > li")).toHaveLength(14);
    expect(rpc).toHaveBeenCalledWith("resumo_resultados_nucleos");
  });

  it("alterna entre os modos: a seção aparece e some, e o botão pressionado acompanha o modo", async () => {
    renderizarMapa();
    fireEvent.click(botaoModo("Núcleos Territoriais"));
    await screen.findByRole("list", { name: "Núcleos em ordem alfabética" });
    expect(botaoModo("Núcleos Territoriais").getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(botaoModo("Municípios"));
    expect(secaoResultados()).toBeNull();
    expect(botaoModo("Municípios").getAttribute("aria-pressed")).toBe("true");
    const chamadas = rpc.mock.calls.length;

    fireEvent.click(botaoModo("Núcleos Territoriais"));
    expect(secaoResultados()).toBeTruthy();
    await waitFor(() => expect(rpc.mock.calls.length).toBeGreaterThanOrEqual(chamadas));
  });

  it("no modo Municípios o painel do município mostra o Núcleo e leva ao Perfil Territorial", () => {
    renderizarMapa();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar município ou território" }), { target: { value: "Cariacica" } });
    fireEvent.click(screen.getByRole("button", { name: "Cariacica" }));
    const painel = screen.getByRole("complementary", { name: "Informações de Cariacica" });
    expect(painel.textContent).toContain("Núcleo TerritorialCariacica");
    expect(screen.getByRole("link", { name: "Ver resultados do Núcleo" }).getAttribute("href")).toBe("/territorio/cariacica?aba=resultados");
    expect(secaoResultados()).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});
