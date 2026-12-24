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

it("compõe o cabeçalho mobile compacto da Coordenação sem alterar o título acessível da marca", async () => {
  getSession.mockResolvedValue({ data: { session: { user: { id: "coordenacao" } } } });
  onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  setMeuNucleo.mockReturnValue({ perfil: { perfil: "COORDENACAO", nome: "Maria Oliveira", userId: "coordenacao" }, pontuacaoConector: 0 });
  const queryClient = new QueryClient();
  const { container } = render(
    <QueryClientProvider client={queryClient}>
      <AppShell titulo="Central de aprovações" subtitulo="Filas independentes de análise" mostrarPontos={false} cabecalhoCoordenacao><div /></AppShell>
    </QueryClientProvider>,
  );

  expect(screen.getByRole("heading", { level: 1, name: "Central de aprovações" })).toBeTruthy();
  expect(screen.getByText("Coordenação").className).toContain("text-white");
  expect(screen.getByRole("img", { name: "Caminhos da Inovação" })).toBeTruthy();
  expect(screen.queryByText("CAMINHOS DA INOVAÇÃO")).toBeNull();
  const header = container.querySelector("header")!;
  expect(header.className).toContain("max-md:min-h-[calc(56px+env(safe-area-inset-top))]");
  const logo = screen.getByRole("img", { name: "Caminhos da Inovação" });
  expect(logo.className).toContain("max-md:!h-8");
  expect(screen.getByRole("heading", { level: 1 }).className).toContain("max-md:!text-base");
  const perfil = await screen.findByRole("button", { name: "Menu do perfil" });
  expect(perfil.className).toContain("h-11");
  expect(perfil.className).toContain("w-11");
});

it("mantém os estilos do cabeçalho compartilhado sem a variação da Coordenação", () => {
  getSession.mockResolvedValue({ data: { session: null } });
  onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  setMeuNucleo.mockReturnValue(null);
  const queryClient = new QueryClient();
  const { container } = render(<QueryClientProvider client={queryClient}><AppShell titulo="ROTA"><div /></AppShell></QueryClientProvider>);
  expect(container.querySelector("header")?.className).not.toContain("max-md:min-h-[calc(56px+env(safe-area-inset-top))]");
});
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: vi.fn(), limparRascunhosComArquivosPendentes: vi.fn(async () => ({ limpezaCompleta: true })) }));

it("shows the mobile back button and uses the parent route without history", async () => {
  getSession.mockResolvedValue({ data: { session: null } });
  onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  setMeuNucleo.mockReturnValue({ perfil: { perfil: "COORDENACAO", nome: "Maria Oliveira", userId: "coordenacao" }, pontuacaoConector: 0 });
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <AppShell titulo="Central" mostrarPontos={false} cabecalhoCoordenacao voltarSomenteMobile rotaPaiVoltar="/coordenacao">
        <nav aria-label="Trilha de navegação" className="hidden md:flex">Panel / Central</nav>
      </AppShell>
    </QueryClientProvider>,
  );

  const voltar = await screen.findByRole("button", { name: "Voltar" });
  expect(voltar.className).toContain("min-h-11");
  expect(voltar.className).toContain("focus-visible:outline");
  expect(voltar.parentElement?.className).toContain("md:hidden");
  const trilha = screen.getByRole("navigation");
  expect(trilha.className).toContain("hidden");
  expect(trilha.className).toContain("md:flex");
  expect(trilha.getAttribute("data-mobile-uma-linha")).toBeNull();

  await userEvent.click(voltar);
  expect(navigate).toHaveBeenCalledWith({ to: "/coordenacao", replace: true });
});

it("hides the back action on the Coordination overview", async () => {
  getSession.mockResolvedValue({ data: { session: null } });
  onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  setMeuNucleo.mockReturnValue({ perfil: { perfil: "COORDENACAO", nome: "Maria Oliveira", userId: "coordenacao" }, pontuacaoConector: 0 });
  const queryClient = new QueryClient();
  const { container } = render(<QueryClientProvider client={queryClient}><AppShell titulo="Overview" mostrarPontos={false} cabecalhoCoordenacao><div /></AppShell></QueryClientProvider>);
  expect(container.querySelector("main > div")?.className).toBe("hidden");
});
it.each([
  { perfil: "CONECTOR", mostrarPontos: true, cabecalhoCoordenacao: false },
  { perfil: "COORDENACAO", mostrarPontos: false, cabecalhoCoordenacao: true },
  { perfil: "ADMINISTRADOR", mostrarPontos: false, cabecalhoCoordenacao: true },
])("mostra 'Wiki da Inovação' e 'Reportar problema' no menu do perfil para $perfil", async ({ perfil, mostrarPontos, cabecalhoCoordenacao }) => {
  const { LINK_REPORTAR_PROBLEMA } = await import("@/config/feedback");
  getSession.mockResolvedValue({ data: { session: { user: { id: perfil } } } });
  onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  setMeuNucleo.mockReturnValue({ perfil: { perfil, nome: "Pessoa Teste", userId: perfil }, pontuacaoConector: 0 });
  const queryClient = new QueryClient();
  const { container } = render(
    <QueryClientProvider client={queryClient}>
      <AppShell titulo="Área" mostrarPontos={mostrarPontos} cabecalhoCoordenacao={cabecalhoCoordenacao}><div /></AppShell>
    </QueryClientProvider>,
  );

  const usuario = userEvent.setup();
  await usuario.click(await screen.findByRole("button", { name: "Menu do perfil" }));
  const item = await screen.findByRole("menuitem", { name: "Reportar problema (abre em nova aba)" });
  expect(item.tagName).toBe("A");
  expect(item.getAttribute("href")).toBe(LINK_REPORTAR_PROBLEMA);
  expect(item.getAttribute("target")).toBe("_blank");
  expect(item.getAttribute("rel")).toBe("noopener noreferrer");
  expect(item.className).toContain("min-h-11");
  expect(item.className).toContain("focus-visible:ring-2");
  expect(item.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  const itens = screen.getAllByRole("menuitem").map((el) => el.textContent?.trim());
  expect(itens).toEqual(["Meu perfil", "Wiki da Inovação", "Reportar problema", "Sair"]);
  const wiki = screen.getByRole("menuitem", { name: "Wiki da Inovação" });
  expect(wiki.tagName).toBe("A");
  expect(wiki.getAttribute("to")).toBe("/wiki");
  expect(wiki.getAttribute("href")).not.toBe("#");
  expect(wiki.className).toContain("min-h-11");
  expect(wiki.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  expect(document.querySelectorAll('a[href="#"]')).toHaveLength(0);
  expect(container.querySelectorAll('a[href="#"]')).toHaveLength(0);
});
