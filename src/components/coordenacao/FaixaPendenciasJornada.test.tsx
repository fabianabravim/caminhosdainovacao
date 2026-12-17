import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FaixaPendenciasJornada, type JornadaPendencia } from "@/components/coordenacao/FaixaPendenciasJornada";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode; [key: string]: unknown }) => <a href={to} {...props}>{children}</a>,
}));

afterEach(cleanup);

const jornadas: JornadaPendencia[] = [
  { id: "reconhecer", nome: "Reconhecer", aguardandoAnalise: 2 },
  { id: "ouvir", nome: "Ouvir", aguardandoAnalise: 0 },
  { id: "traduzir", nome: "Traduzir", aguardandoAnalise: 1 },
];

function renderFaixa(overrides: Partial<React.ComponentProps<typeof FaixaPendenciasJornada>> = {}) {
  return render(<FaixaPendenciasJornada carregando={false} falha={false} total={3} parcial={false} jornadas={jornadas} aoTentarNovamente={vi.fn()} {...overrides} />);
}

describe("FaixaPendenciasJornada", () => {
  it("apresenta estado neutro sem selos quando não há pendências", () => {
    const { container } = renderFaixa({ total: 0 });
    expect(screen.getByRole("heading", { name: "Nenhum registro aguardando análise" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abrir Central de aprovações" })).toBeTruthy();
    expect(screen.queryByLabelText("Jornadas com pendências")).toBeNull();
    expect(container.querySelector("[style*='background-color: rgb(253, 240, 204)']")).toBeNull();
  });

  it("mostra somente jornadas pendentes e um único ícone no título", () => {
    renderFaixa();
    const grupo = screen.getByLabelText("Jornadas com pendências");
    expect(within(grupo).getByText("Reconhecer: 2 aguardando análise")).toBeTruthy();
    expect(within(grupo).getByText("Traduzir: 1 aguardando análise")).toBeTruthy();
    expect(within(grupo).queryByText("Ouvir: 0 aguardando análise")).toBeNull();
    expect(screen.getByRole("link", { name: "Abrir Central de aprovações" }).querySelector("svg")).toBeNull();
    expect(screen.getByRole("heading", { name: "3 registros aguardando análise" }).parentElement?.parentElement?.querySelectorAll("svg")).toHaveLength(1);
    expect(screen.getByText("3 registros aguardando análise")).toBeTruthy();
  });

  it.each([
    [1, "1 registro aguardando análise"],
    [3, "3 registros aguardando análise"],
  ])("usa plural correto para total %i", (total, texto) => {
    renderFaixa({ total });
    expect(screen.getByRole("heading", { name: texto })).toBeTruthy();
  });

  it("não afirma zero quando a contagem está parcial", () => {
    renderFaixa({ total: 0, parcial: true });
    expect(screen.getByRole("heading", { name: /não foi possível confirmar/ })).toBeTruthy();
    expect(screen.queryByText("Nenhum registro aguardando análise")).toBeNull();
    expect(screen.queryByText("0 registros aguardando análise")).toBeNull();
  });

  it("marca uma contagem parcial positiva e mantém somente os selos disponíveis com pendência", () => {
    renderFaixa({ total: 2, parcial: true, jornadas: jornadas.slice(0, 1) });
    expect(screen.getByText("Contagem parcial: algumas fontes não estão disponíveis.")).toBeTruthy();
    expect(screen.getByText("2 registros aguardando análise")).toBeTruthy();
    expect(screen.getByText("Reconhecer: 2 aguardando análise")).toBeTruthy();
  });

  it("apresenta progresso sem número durante o carregamento", () => {
    renderFaixa({ carregando: true, total: undefined });
    expect(screen.getByRole("status", { name: "Carregando pendências por jornada" })).toBeTruthy();
    expect(screen.getByText("Carregando pendências…")).toBeTruthy();
    expect(screen.queryByText(/0 registros/)).toBeNull();
  });

  it("permite tentar novamente após falha sem mostrar zero", () => {
    const aoTentarNovamente = vi.fn();
    renderFaixa({ falha: true, total: undefined, aoTentarNovamente });
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Falha ao carregar")).toBeTruthy();
    expect(aoTentarNovamente).toHaveBeenCalledOnce();
    expect(screen.queryByText(/0 registros/)).toBeNull();
  });
});
