import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { EtapaOuvir } from "@/components/jornada/EtapaOuvir";
import { MissoesTerritorio } from "@/components/jornada/MissoesTerritorio";

const mocks = vi.hoisted(() => ({
  perfil: { perfil: "CONECTOR", userId: "conector-teste", nucleoId: "serra" },
  entrevistas: [] as Array<Record<string, unknown>>,
  consultaErro: null as Error | null,
}));

vi.mock("@/context/meuNucleoBase", () => ({
  useMeuNucleo: () => ({ perfil: mocks.perfil, missoesPorMovimento: () => [] }),
}));
vi.mock("@/components/jornada/registroAtividadeBase", () => ({ useRegistroAtividade: () => ({ abrirMissao: vi.fn() }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: ReactNode; [key: string]: unknown }) =>
    createElement("a", { href: to, ...props }, children),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: mocks.entrevistas, isLoading: false, error: mocks.consultaErro }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/ouvir.functions", () => ({ listarEntrevistasOuvir: vi.fn() }));
vi.mock("@/components/jornada/FormularioGestoresPublicos", () => ({ FormularioGestoresPublicos: () => null }));
vi.mock("@/components/jornada/FormularioInovadores", () => ({ FormularioInovadores: () => <div data-testid="formulario-inovadores">Instrumento 4 aberto</div> }));
vi.mock("@/components/jornada/RelatorioEntrevistaOuvir", () => ({ RelatorioEntrevistaOuvir: () => null }));

afterEach(() => {
  cleanup();
  mocks.entrevistas = [];
  mocks.consultaErro = null;
});

describe("cartões dos instrumentos OUVIR", () => {
  it("mostra os quatro instrumentos, XP e habilita os quatro roteiros oficiais disponíveis", () => {
    const { container } = render(<EtapaOuvir />);
    const titulos = ["Gestores Públicos", "Setor Produtivo", "Instituições de Pesquisa e Inovação", "Inovadores"];
    for (const titulo of titulos) expect(screen.getByRole("heading", { name: titulo })).toBeTruthy();

    const pontuacoes = screen.getAllByText("+100 XP");
    expect(pontuacoes).toHaveLength(4);
    for (const pontuacao of pontuacoes) {
      expect(pontuacao.parentElement?.className).toContain("text-right");
      expect(pontuacao.parentElement?.children.item(1)?.className).toContain("leading-snug");
    }
    expect(screen.getAllByText("Cada entrevista realizada gera 100 XP após validação da Coordenação.")).toHaveLength(4);
    expect(screen.getByRole("heading", { name: "Entrevistas registradas" })).toBeTruthy();
    const botoes = screen.getAllByRole("button", { name: "Iniciar entrevista" });
    expect(botoes).toHaveLength(4);
    expect(botoes.every((botao) => (botao as HTMLButtonElement).disabled)).toBe(false);

    const grade = container.querySelector(".auto-rows-fr");
    expect(grade?.className).toContain("grid-cols-1");
    expect(grade?.className).toContain("gap-2.5");
    expect(grade?.className).toContain("md:grid-cols-2");
  });

  it("abre o formulário Inovadores mesmo quando a consulta de situação falha", () => {
    mocks.consultaErro = new Error("falha simulada de consulta");
    render(<EtapaOuvir compacta />);

    const cartao = screen.getByRole("heading", { name: "Inovadores" }).closest("article");
    expect(within(cartao as HTMLElement).getByText("Situação indisponível")).toBeTruthy();
    const iniciar = within(cartao as HTMLElement).getByRole("button", { name: "Iniciar entrevista" });
    expect((iniciar as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(iniciar);
    expect(screen.getByTestId("formulario-inovadores")).toBeTruthy();
  });

  it("exibe status independentes de entrevistas do mesmo instrumento", () => {
    mocks.entrevistas = [
      { id: "aprovada", instrumento: "gestores_publicos", status: "aprovada", conector_id: "conector-teste", nucleo_id: "serra", resposta: { identificacao: {} }, avaliacoes: [] },
      { id: "pendente", instrumento: "gestores_publicos", status: "pendente_validacao", conector_id: "conector-teste", nucleo_id: "serra", resposta: { identificacao: {} }, avaliacoes: [] },
    ];
    render(<EtapaOuvir />);

    const cartao = screen.getByRole("heading", { name: "Gestores Públicos" }).closest("article");
    expect(cartao).toBeTruthy();
    expect(within(cartao as HTMLElement).getByText("Aprovadas: 1")).toBeTruthy();
    expect(within(cartao as HTMLElement).getByText("Em validação: 1")).toBeTruthy();
  });

  it("renderiza os quatro cartões diretamente dentro da seção OUVIR em /missoes", () => {
    render(<MissoesTerritorio />);
    const tituloOuvir = screen.getByRole("heading", { name: "Ouvir" });
    expect(tituloOuvir.className).toContain("font-brand-condensed");
    expect(tituloOuvir.className).toContain("text-2xl");
    expect(tituloOuvir.className).toContain("font-bold");
    expect(tituloOuvir.className).toContain("leading-8");
    expect(tituloOuvir.className).toContain("tracking-tight");
    expect(screen.getAllByRole("button", { name: "Iniciar entrevista" })).toHaveLength(4);
    expect(screen.queryByText("Abrir instrumentos OUVIR")).toBeNull();
    expect(screen.queryByText("Realizar escuta territorial")).toBeNull();
    expect(screen.queryByText("Identificar oportunidade ou lacuna")).toBeNull();
  });
});
