import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";

const {
  navigate,
  signOut,
  cancelarConsultas,
  limparConsultas,
  getSession,
  onAuthStateChange,
  setMeuNucleo,
} = vi.hoisted(() => ({
  navigate: vi.fn(),
  signOut: vi.fn(),
  cancelarConsultas: vi.fn(),
  limparConsultas: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  setMeuNucleo: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
  useCanGoBack: () => false,
  useNavigate: () => navigate,
  useRouter: () => ({ history: { canGoBack: () => false, back: vi.fn() } }),
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQueryClient: () => ({ cancelQueries: cancelarConsultas, clear: limparConsultas }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession, onAuthStateChange, signOut } },
}));
vi.mock("@/context/JornadaContext", () => ({
  useJornada: () => ({ pontos: 0, nivelAtual: { nome: "Inicial" } }),
}));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleoOpcional: () => setMeuNucleo() }));
vi.mock("@/components/BottomNav", () => ({ BottomNav: () => null }));
vi.mock("@/components/LinkAdministracao", () => ({ LinkAdministracao: () => null }));
vi.mock("@/components/Celebracao", () => ({ Celebracao: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each([
  { perfil: "Conector", mostrarPontos: true, sessao: { user: { id: "conector" } }, nucleo: null },
  { perfil: "Coordenação", mostrarPontos: false, sessao: null, nucleo: { perfil: { perfil: "COORDENACAO", nome: "Coordenação", userId: "coordenacao" }, pontuacaoConector: 0 } },
])(
  "permite que a Área do $perfil encerre a sessão e retorne ao login",
  async ({ perfil, mostrarPontos, sessao, nucleo }) => {
    getSession.mockResolvedValue({ data: { session: sessao } });
    onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
    signOut.mockResolvedValue({ error: null });
    cancelarConsultas.mockResolvedValue(undefined);
    setMeuNucleo.mockReturnValue(nucleo);
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <AppShell titulo="ROTA" mostrarPontos={mostrarPontos}>
          <div />
        </AppShell>
      </QueryClientProvider>,
    );

    const botaoPerfil = await screen.findByRole("button", { name: "Menu do perfil" });
    if (perfil === "Coordenação") expect(botaoPerfil.className).toContain("grid");
    const usuario = userEvent.setup();
    await usuario.click(screen.getByRole("button", { name: "Menu do perfil" }));
    await usuario.click(await screen.findByRole("menuitem", { name: "Sair" }));

    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
    expect(cancelarConsultas).toHaveBeenCalledOnce();
    expect(limparConsultas).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith({ to: "/entrar", replace: true });
  },
);

it("mantém o avatar completo do Conector nas páginas que ocultam a pontuação", async () => {
  getSession.mockResolvedValue({ data: { session: { user: { id: "conector" } } } });
  onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  setMeuNucleo.mockReturnValue({
    perfil: { perfil: "CONECTOR", nome: "Ana de Souza", userId: "conector" },
    pontuacaoConector: 125,
  });
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <AppShell titulo="Mapeamento de Suporte" mostrarPontos={false}><div /></AppShell>
    </QueryClientProvider>,
  );

  const perfil = await screen.findByRole("button", { name: "Menu do perfil" });
  expect(perfil.textContent).toContain("AS");
  expect(perfil.textContent).toContain("Ana Souza");
  expect(perfil.textContent).toContain("125 pts");
});
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: vi.fn(), limparRascunhosComArquivosPendentes: vi.fn(async () => ({ limpezaCompleta: true })) }));
