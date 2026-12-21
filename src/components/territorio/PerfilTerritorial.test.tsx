import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AreaPerfilTerritorial } from "@/data/territorios.config";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

import { PerfilTerritorial } from "./PerfilTerritorial";

function Controlado({ inicial = "resultados", nucleoId = "cariacica", aoSelecionar = vi.fn() }: {
  inicial?: AreaPerfilTerritorial;
  nucleoId?: string;
  aoSelecionar?: (aba: AreaPerfilTerritorial) => void;
}) {
  const [aba, setAba] = useState<AreaPerfilTerritorial>(inicial);
  return <PerfilTerritorial nucleoId={nucleoId} aba={aba} aoSelecionarAba={(proxima) => { aoSelecionar(proxima); setAba(proxima); }} />;
}

function renderizar(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  rpc.mockReset();
  rpc.mockResolvedValue({ data: [{ nucleo_id: "cariacica", tipo: "ouvir", instrumento: "gestores_publicos", total: 1 }], error: null });
});
afterEach(cleanup);

describe("PerfilTerritorial", () => {
  it("abre em Resultados como primeira aba, sem Descobertas nem Visão geral", async () => {
    renderizar(<Controlado />);
    const abas = screen.getAllByRole("tab");
    expect(abas.map((aba) => aba.textContent)).toEqual(["Resultados", "Vocações", "Potencialidades e desafios", "Inovação"]);
    expect(abas[0]!.getAttribute("aria-selected")).toBe("true");
    expect(abas.slice(1).every((aba) => aba.getAttribute("aria-selected") === "false")).toBe(true);
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe("aba-perfil-resultados");
    expect(screen.queryByRole("tab", { name: "Descobertas" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Visão geral" })).toBeNull();
    expect((await screen.findByTestId("total-aprovados-nucleo")).textContent).toBe("1");
  });

  it("navega pelas abas com as setas, Home e End, avisando a rota", () => {
    const aoSelecionar = vi.fn();
    renderizar(<Controlado aoSelecionar={aoSelecionar} />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "Resultados" }), { key: "ArrowRight" });
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Vocações" }));
    fireEvent.keyDown(screen.getByRole("tab", { name: "Vocações" }), { key: "End" });
    fireEvent.keyDown(screen.getByRole("tab", { name: "Inovação" }), { key: "ArrowRight" });
    fireEvent.keyDown(screen.getByRole("tab", { name: "Resultados" }), { key: "ArrowLeft" });
    fireEvent.keyDown(screen.getByRole("tab", { name: "Inovação" }), { key: "Home" });
    expect(aoSelecionar.mock.calls.map(([aba]) => aba)).toEqual(["vocacoes", "inovacao", "resultados", "inovacao", "resultados"]);
    expect(screen.getByRole("tab", { name: "Resultados" }).getAttribute("tabindex")).toBe("0");
    expect(screen.getByRole("tab", { name: "Inovação" }).getAttribute("tabindex")).toBe("-1");
  });

  it("mantém Vocações, Potencialidades e desafios e Inovação como Contexto do território com o selo de fonte", () => {
    renderizar(<Controlado inicial="vocacoes" nucleoId="caparao" />);
    const painel = screen.getByRole("tabpanel");
    expect(painel.textContent).toContain("Contexto do território");
    expect(painel.textContent).toContain("Vocações do território");
    expect(painel.textContent).toContain("Cafeicultura, com destaque para cafés especiais");
    expect(painel.textContent).toContain("Dado de referência · Fonte: Desenvolvimento Regional Sustentável — DRS/IJSN.");

    fireEvent.click(screen.getByRole("tab", { name: "Potencialidades e desafios" }));
    expect(screen.getByRole("tabpanel").textContent).toContain("Parque Nacional do Caparaó e Pico da Bandeira");
    expect(screen.getByRole("tabpanel").textContent).toContain("Desafios");

    fireEvent.click(screen.getByRole("tab", { name: "Inovação" }));
    expect(screen.getByRole("tabpanel").textContent).toContain("Pontos fortes identificados");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("mostra municípios e a nota de apresentação no cabeçalho, com o nome do catálogo local", () => {
    renderizar(<Controlado nucleoId="serra" inicial="vocacoes" />);
    const cabecalho = screen.getByRole("banner");
    expect(cabecalho.textContent).toContain("Núcleo Serra e Fundão");
    expect(cabecalho.textContent).toContain("Serra");
    expect(cabecalho.textContent).toContain("Fundão");
    expect(cabecalho.textContent).toContain("Dados de referência em consolidação para adequação à divisão territorial");

    cleanup();
    renderizar(<Controlado nucleoId="caparao" inicial="vocacoes" />);
    expect(screen.getByRole("banner").textContent).toContain("Apresentação territorial ainda não disponível.");
    expect(screen.getByRole("banner").textContent).toContain("Dores do Rio Preto");
  });

  it("no celular mostra as quatro abas em grade 2×2, sem rolagem horizontal, com alvo de 44px; de sm em diante, uma linha", () => {
    renderizar(<Controlado />);
    const lista = screen.getByRole("tablist", { name: "Áreas do Perfil Territorial" });
    const classesLista = lista.className.split(/\s+/);
    expect(classesLista).toEqual(expect.arrayContaining(["grid", "grid-cols-2", "sm:flex", "sm:flex-nowrap"]));
    expect(lista.className).not.toMatch(/overflow-x|overflow-auto|-mx-4/);
    let ancestral: HTMLElement | null = lista;
    while (ancestral) {
      expect(ancestral.className?.toString() ?? "").not.toMatch(/overflow-x-(auto|scroll)/);
      ancestral = ancestral.parentElement;
    }

    const abas = screen.getAllByRole("tab");
    expect(abas).toHaveLength(4);
    expect([...lista.children].filter((filho) => filho.getAttribute("role") === "tab")).toHaveLength(4);
    for (const aba of abas) {
      const classesAba = aba.className.split(/\s+/);
      expect(classesAba).toEqual(expect.arrayContaining(["min-h-11", "w-full", "min-w-0", "sm:w-auto", "sm:whitespace-nowrap", "focus-visible:outline-2"]));
      expect(classesAba).not.toContain("whitespace-nowrap");
      expect(aba.getAttribute("aria-controls")).toMatch(/^painel-perfil-/);
    }
    expect(screen.getByRole("tab", { name: "Potencialidades e desafios" }).textContent).toBe("Potencialidades e desafios");
    const ativa = screen.getByRole("tab", { selected: true });
    expect(ativa.className).toContain("bg-primary");
    expect(ativa.className).toContain("text-primary-foreground");

    const separador = lista.querySelector("[data-separador-contexto]")!;
    expect(separador.getAttribute("aria-hidden")).toBe("true");
    expect(separador.className.split(/\s+/)).toEqual(expect.arrayContaining(["hidden", "sm:block", "w-px"]));
    expect(separador.textContent).toBe("");
    expect(lista.textContent).not.toContain("Contexto do território");
  });

  it("oculta o chip quando o único município tem o nome do Núcleo e mostra os chips com quebra quando há vários", () => {
    renderizar(<Controlado nucleoId="cariacica" />);
    const cabecalho = screen.getByRole("banner");
    expect(cabecalho.querySelector("h2")?.textContent).toBe("Núcleo Cariacica");
    expect(screen.queryByTestId("municipios-nucleo")).toBeNull();
    expect(cabecalho.querySelectorAll("li")).toHaveLength(0);
    expect(cabecalho.textContent).not.toContain("Municípios do Núcleo");

    cleanup();
    renderizar(<Controlado nucleoId="caparao" />);
    const municipios = screen.getByTestId("municipios-nucleo");
    const chips = municipios.querySelectorAll("li");
    expect(chips).toHaveLength(12);
    expect(municipios.querySelector("ul")?.className).toContain("flex-wrap");
    for (const chip of chips) expect(chip.className).toEqual(expect.stringContaining("max-w-full"));
  });

  it("cabeçalho mais compacto no celular, com título menor que no desktop", () => {
    renderizar(<Controlado />);
    const cabecalho = screen.getByRole("banner");
    expect(cabecalho.className.split(/\s+/)).toEqual(expect.arrayContaining(["px-4", "py-5", "sm:px-8", "sm:py-8"]));
    expect(cabecalho.querySelector("h2")!.className.split(/\s+/)).toEqual(expect.arrayContaining(["text-3xl", "sm:text-5xl", "break-words"]));
  });

  const ocorrencias = () => (document.body.textContent ?? "").split("Contexto do território").length - 1;

  it("a barra tem exatamente 4 abas e nenhum rótulo de contexto, em qualquer aba", () => {
    for (const aba of ["resultados", "vocacoes", "potencialidades", "inovacao"] as const) {
      renderizar(<Controlado inicial={aba} nucleoId="caparao" />);
      const lista = screen.getByRole("tablist", { name: "Áreas do Perfil Territorial" });
      expect(screen.getAllByRole("tab")).toHaveLength(4);
      expect(lista.querySelectorAll('[role="tab"]')).toHaveLength(4);
      expect(lista.textContent).toBe("ResultadosVocaçõesPotencialidades e desafiosInovação");
      cleanup();
    }
  });

  it.each(["vocacoes", "potencialidades", "inovacao"] as const)("na aba de contexto %s, Contexto do território aparece uma única vez, integrado ao selo de fonte", (aba) => {
    renderizar(<Controlado inicial={aba} nucleoId="caparao" />);
    expect(ocorrencias()).toBe(1);
    const etiqueta = screen.getByText("Contexto do território");
    expect(etiqueta.hasAttribute("data-etiqueta-selo")).toBe(true);
    const selo = etiqueta.parentElement!;
    expect(selo.textContent).toContain("Dado de referência · Fonte: Desenvolvimento Regional Sustentável — DRS/IJSN.");
    expect(screen.getByRole("tabpanel").contains(etiqueta)).toBe(true);
    const primeiroSelo = screen.getByRole("tabpanel").querySelector("section span");
    expect(primeiroSelo?.contains(etiqueta)).toBe(true);
  });

  it("na aba Resultados, Contexto do território não aparece", async () => {
    renderizar(<Controlado nucleoId="cariacica" />);
    await screen.findByTestId("total-aprovados-nucleo");
    expect(ocorrencias()).toBe(0);
  });
});
