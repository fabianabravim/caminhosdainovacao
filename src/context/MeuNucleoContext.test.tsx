import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MeuNucleoProvider } from "./MeuNucleoContext";
import { useMeuNucleo } from "./meuNucleoBase";
import type { DadosAtividade } from "@/types";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  vincular: vi.fn(),
  compartilhadas: vi.fn(),
  acessoMapeamento: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from, auth: { getUser: mocks.getUser } },
}));
vi.mock("@/lib/acesso.functions", () => ({ vincularPerfilAutorizado: mocks.vincular }));
vi.mock("@/lib/mapeamentoAmbiente.functions", () => ({ consultarAcessoMapeamento: mocks.acessoMapeamento }));

const perfil = {
  user_id: "autor", nome: "Conector de teste", email: "teste@example.invalid",
  nucleo_id: "serra", ativo: true, demonstrativo: false,
};

function Jornada() {
  const { perfil: atual, atividadesCompartilhadas } = useMeuNucleo();
  return <div>{atual.nome} | {atividadesCompartilhadas.length} compartilhadas</div>;
}

function JornadaPontos() {
  const { pontuacaoTotal } = useMeuNucleo();
  return <div>{pontuacaoTotal} XP</div>;
}

let registrarAtividade: ReturnType<typeof useMeuNucleo>["registrarAtividade"];

function JornadaComCadastro() {
  const contexto = useMeuNucleo();
  registrarAtividade = contexto.registrarAtividade;
  return <div>{contexto.perfil.nome}</div>;
}

function atividadeArticulacaoBanco(status: string, id: string, conectorId: string) {
  return {
    id, conector_id: conectorId, nucleo_id: "serra",
    tipo_id: "articulacoes_realizadas", missao_id: "tra-articulacoes-realizadas",
    data: "2026-12-10", municipio: "Serra", local: "", titulo: "Reunião de articulação",
    descricao: "", atores: "", resultados: "", observacoes: "", localizacao: "",
    evidencia_foto: null, evidencia_documento: null, evidencia_link: null, evidencias_ids: [],
    origem_dados_secundarios: false, forma_realizacao: null, conector_participante_id: null,
    participantes_identificacao: null, dados_especificos: {}, fonte_contribuicao: "articulacoes_realizadas",
    missoes_relacionadas: ["tra-articulacoes-realizadas"], status, created_at: "2026-12-10T12:00:00.000Z",
    demonstrativo: false,
  };
}

function preparar({
  nucleo = perfil.nucleo_id,
  ativo = true,
  papel = "CONECTOR",
  erroPerfil = false,
  primeiroAcesso = false,
  erroDadosNucleo = false,
  atividadesRegistradas = [] as Record<string, unknown>[],
}: { nucleo?: string | null; ativo?: boolean; papel?: string | null; erroPerfil?: boolean; primeiroAcesso?: boolean; erroDadosNucleo?: boolean; atividadesRegistradas?: Record<string, unknown>[] } = {}) {
  let perfilDisponivel = !primeiroAcesso;
  mocks.vincular.mockImplementation(async () => { perfilDisponivel = true; });
  mocks.getUser.mockResolvedValue({ data: { user: { id: perfil.user_id } }, error: null });
  mocks.from.mockImplementation((tabela: string) => {
    const filtros: Record<string, unknown> = {};
    const query = {
      select: () => query,
      insert: (registro: unknown) => { mocks.insert(registro); return query; },
      eq: (campo: string, valor: unknown) => { filtros[campo] = valor; return query; },
      neq: () => query,
      maybeSingle: async () => {
        if (tabela === "user_roles") return { data: papel ? { role: papel } : null, error: null };
        if (erroPerfil) return { data: null, error: { code: "42501" } };
        return { data: perfilDisponivel ? { ...perfil, ativo, nucleo_id: nucleo } : null, error: null };
      },
      order: async () => "conector_participante_id" in filtros
        ? mocks.compartilhadas()
        : tabela === "atividades_conectores"
          ? erroDadosNucleo ? { data: null, error: { code: "42501" } } : { data: atividadesRegistradas, error: null }
          : { data: [], error: null },
      then: (resolve: (resultado: unknown) => void) => {
        if (tabela === "pontuacoes_missoes") {
          const data = filtros["referencia_tipo"] === "entrevista_ouvir" ? [{ referencia_id: "entrevista-1" }, { referencia_id: "entrevista-2" }] : [];
          return Promise.resolve({ data, error: null }).then(resolve);
        }
        if (tabela === "mapeamentos_ambientes") return Promise.resolve({ data: [], error: null }).then(resolve);
        return Promise.resolve(erroDadosNucleo ? { data: null, error: { code: "42P01" } } : { data: [perfil], error: null }).then(resolve);
      },
    };
    return query;
  });
}

describe("acesso à Jornada", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.acessoMapeamento.mockResolvedValue({ global: false, nucleos: [] });
    mocks.compartilhadas.mockResolvedValue({ data: null, error: { code: "42703" } });
  });
  afterEach(cleanup);

  it("mantém conteúdo público renderizado enquanto não há perfil autenticado disponível", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error("sem sessão") });
    render(<MeuNucleoProvider fallbackOnUnavailable><div>Descobertas públicas</div></MeuNucleoProvider>);
    expect(await screen.findByText("Descobertas públicas")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Acesso não disponível")).toBeNull());
  });

  it("mantém o acesso autorizado mesmo quando a equipe e as atividades não podem ser consultadas", async () => {
    preparar({ erroDadosNucleo: true });
    const avisos = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
      expect(await screen.findByText("Conector de teste | 0 compartilhadas")).toBeTruthy();
      await waitFor(() => expect(avisos).toHaveBeenCalledTimes(2));
      expect(screen.queryByText("Acesso não disponível")).toBeNull();
    } finally {
      avisos.mockRestore();
    }
  });

  it("abre a Jornada antes de consultar participantes e tolera a coluna ausente em homologação", async () => {
    preparar();
    mocks.compartilhadas.mockImplementation(async () => {
      expect(screen.getByText("Conector de teste | 0 compartilhadas")).toBeTruthy();
      return { data: null, error: { code: "42703" } };
    });
    render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
    expect(await screen.findByText("Conector de teste | 0 compartilhadas")).toBeTruthy();
    await waitFor(() => expect(mocks.compartilhadas).toHaveBeenCalledOnce());
    expect(screen.queryByText("Acesso não disponível")).toBeNull();
    expect(mocks.vincular).not.toHaveBeenCalled();
  });

  it("carrega o histórico compartilhado quando a coluna existe", async () => {
    preparar();
    mocks.compartilhadas.mockResolvedValue({ data: [{ id: "compartilhada" }], error: null });
    render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
    expect(await screen.findByText("Conector de teste | 1 compartilhadas")).toBeTruthy();
  });

  it("apresenta no total de XP os pontos histÃ³ricos das entrevistas OUVIR", async () => {
    preparar();
    render(<MeuNucleoProvider><JornadaPontos /></MeuNucleoProvider>);
    expect(await screen.findByText("200 XP")).toBeTruthy();
  });

  it.each([
    ["aprovada", 250],
    ["em_validacao", 200],
    ["ajustes_solicitados", 200],
    ["rascunho", 200],
  ] as const)("soma Articulações Realizadas no total somente quando %s", async (status, esperado) => {
    preparar({ atividadesRegistradas: [
      atividadeArticulacaoBanco(status, "atividade-art-propria", "autor"),
      atividadeArticulacaoBanco("aprovada", "atividade-art-outro-conector", "outro-conector"),
    ] });
    render(<MeuNucleoProvider><JornadaPontos /></MeuNucleoProvider>);
    expect(await screen.findByText(`${esperado} XP`)).toBeTruthy();
  });

  it.each([
    [{ ativo: false }, "Seu perfil não está autorizado para acessar a Jornada."],
    [{ erroPerfil: true }, "Seu perfil não está autorizado para acessar a Jornada."],
    [{ nucleo: null }, "Este perfil não possui um Núcleo Territorial vinculado."],
    [{ papel: null }, "O papel deste perfil não foi encontrado."],
  ] as const)("preserva os bloqueios de autorização %#", async (opcoes, aviso) => {
    preparar(opcoes);
    render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
    expect(await screen.findByText(aviso)).toBeTruthy();
    expect(mocks.compartilhadas).not.toHaveBeenCalled();
    expect(mocks.vincular).not.toHaveBeenCalled();
  });

  it("permite Conector sem nucleo_id somente com autorização explícita de teste", async () => {
    preparar({ nucleo: null });
    mocks.acessoMapeamento.mockResolvedValue({ global: true, nucleos: [{ id: "serra", nome: "Serra" }] });
    render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
    expect(await screen.findByText("Conector de teste | 0 compartilhadas")).toBeTruthy();
    expect(screen.queryByText("Acesso não disponível")).toBeNull();
    expect(mocks.acessoMapeamento).toHaveBeenCalledOnce();
  });

  it("permite a Coordenação sem Núcleo e dispensa a consulta de participantes", async () => {
    preparar({ nucleo: null, papel: "COORDENACAO" });
    render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
    expect(await screen.findByText("Conector de teste | 0 compartilhadas")).toBeTruthy();
    expect(mocks.compartilhadas).not.toHaveBeenCalled();
  });

  it("mantém o vínculo autorizado quando o perfil ainda não existe", async () => {
    preparar({ primeiroAcesso: true });
    render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
    expect(await screen.findByText("Conector de teste | 0 compartilhadas")).toBeTruthy();
    expect(mocks.vincular).toHaveBeenCalledOnce();
  });

  it("exige uma sessão válida antes de consultar perfis", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    render(<MeuNucleoProvider><Jornada /></MeuNucleoProvider>);
    expect(await screen.findByText("Sua sessão não está disponível.")).toBeTruthy();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("recusa gravação sem missão válida antes de persistir a atividade", async () => {
    preparar({ erroDadosNucleo: true });
    render(<MeuNucleoProvider><JornadaComCadastro /></MeuNucleoProvider>);
    expect(await screen.findByText("Conector de teste")).toBeTruthy();
    const dados: DadosAtividade = {
      tipoId: "escuta_territorial", data: "2026-12-04", municipio: "Serra", local: "",
      titulo: "Escuta", descricao: "", atores: "", resultados: "", observacoes: "Observações finais de teste",
      localizacao: "", evidenciasIds: ["foto-teste"],
    };
    await expect(registrarAtividade(dados)).rejects.toThrow("missão válida e compatível");
    await expect(registrarAtividade({ ...dados, missaoId: "exp-ambiente" })).rejects.toThrow("missão válida e compatível");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
