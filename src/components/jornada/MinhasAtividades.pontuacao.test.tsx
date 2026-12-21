import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MinhasAtividades } from "./MinhasAtividades";
import type { AtividadeRegistrada } from "@/types";

const estado = vi.hoisted(() => ({ atividades: [] as AtividadeRegistrada[], compartilhadas: [] as AtividadeRegistrada[], participacoes: [] as Record<string, unknown>[] }));
const participacoesRpc = vi.hoisted(() => vi.fn(async () => estado.participacoes));

vi.mock("@/context/meuNucleoBase", () => ({
  useMeuNucleo: () => ({ atividades: estado.atividades, atividadesCompartilhadas: estado.compartilhadas, perfil: { userId: "conector-1" } }),
}));
vi.mock("@/components/jornada/registroAtividadeBase", () => ({ useRegistroAtividade: () => ({ abrir: vi.fn() }) }));
vi.mock("@/components/jornada/EvidenciasFotograficas", () => ({ ConsultarEvidenciasFotograficas: () => null }));
vi.mock("@/components/jornada/ParticipantesAtividade", () => ({ DetalhesParticipantesAtividade: () => null }));
vi.mock("@/components/jornada/FormularioMapeamentoOportunidadesLacunas", () => ({ RespostasMapeamentoOportunidadesLacunas: () => null }));
vi.mock("@/components/jornada/FormularioArticulacoesRealizadas", () => ({ RespostasArticulacao: () => null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/ouvir.functions", () => ({ listarMinhasParticipacoesOuvir: participacoesRpc, listarEntrevistasOuvir: vi.fn(async () => []) }));

afterEach(() => {
  cleanup();
  estado.atividades = [];
  estado.compartilhadas = [];
  estado.participacoes = [];
  participacoesRpc.mockClear();
});

beforeEach(() => {
  estado.participacoes = [];
  participacoesRpc.mockImplementation(async () => estado.participacoes);
});

function renderHistorico() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><MinhasAtividades /></QueryClientProvider>);
}

function atividade(status: AtividadeRegistrada["status"]): AtividadeRegistrada {
  return {
    id: "art-1", conectorId: "conector-1", tipoId: "articulacoes_realizadas",
    missaoId: "tra-articulacoes-realizadas", fonteContribuicao: "articulacoes_realizadas",
    status, criadoEm: "2026-12-10T12:00:00.000Z", data: "2026-12-10", municipio: "Serra",
    local: "", titulo: "Reunião de articulação", descricao: "", atores: "", resultados: "",
    observacoes: "", localizacao: "", missoesRelacionadas: ["tra-articulacoes-realizadas"],
  };
}

describe("pontuação de Articulações Realizadas no histórico", () => {
  it("mostra +50 XP quando o registro está aprovado", () => {
    estado.atividades = [atividade("aprovada")];
    renderHistorico();
    expect(screen.getByText("+50 XP")).toBeTruthy();
  });

  it.each(["rascunho", "em_validacao", "ajustes_solicitados"] as const)("não concede pontos no status %s", (status) => {
    estado.atividades = [atividade(status)];
    renderHistorico();
    expect(screen.queryByText("+50 XP")).toBeNull();
  });

  it.each([
    ["primeiro participante", { conectorParticipanteId: "conector-1", participantesAdicionaisIds: ["conector-3"] }],
    ["participante adicional", { conectorParticipanteId: "conector-2", participantesAdicionaisIds: ["conector-1"] }],
  ] as const)("mostra +50 XP para o %s de uma Articulação aprovada", (_rotulo, participacao) => {
    estado.compartilhadas = [{ ...atividade("aprovada"), id: "art-compartilhada", conectorId: "autor-a", formaRealizacao: "dupla", ...participacao, participantesAdicionaisIds: [...participacao.participantesAdicionaisIds] }];
    renderHistorico();
    expect(screen.getAllByText("+50 XP")).toHaveLength(1);
  });

  it("não concede selo ao participante enquanto o registro não está aprovado", () => {
    estado.compartilhadas = [{ ...atividade("em_validacao"), id: "art-pendente", conectorId: "autor-a", formaRealizacao: "dupla", conectorParticipanteId: "conector-1", participantesAdicionaisIds: [] }];
    renderHistorico();
    expect(screen.getByText("Reunião de articulação")).toBeTruthy();
    expect(screen.queryByText("+50 XP")).toBeNull();
  });

  it("não duplica o selo quando o registro próprio também chega pela lista compartilhada", () => {
    estado.atividades = [{ ...atividade("aprovada"), formaRealizacao: "dupla", conectorParticipanteId: "conector-2", participantesAdicionaisIds: [] }];
    estado.compartilhadas = [{ ...atividade("aprovada"), formaRealizacao: "dupla", conectorParticipanteId: "conector-2", participantesAdicionaisIds: [] }];
    renderHistorico();
    expect(screen.getAllByText("+50 XP")).toHaveLength(1);
  });

  it("não pontua registro antigo que só cita o Conector em dados_especificos.pesquisadores", () => {
    estado.atividades = [{
      ...atividade("aprovada"), id: "art-legado", conectorId: "autor-a", formaRealizacao: null, conectorParticipanteId: null, participantesAdicionaisIds: [],
      dadosEspecificos: { pesquisadores: [JSON.stringify({ id: "conector-1", nome: "Conector Um", nucleo: "Serra", tipo: "perfil" })] },
    }];
    renderHistorico();
    expect(screen.queryByText("+50 XP")).toBeNull();
  });

  it("não aplica a pontuação da missão a outras atividades aprovadas", () => {
    estado.atividades = [{ ...atividade("aprovada"), tipoId: "articulacao", missaoId: "con-articulacao" }];
    renderHistorico();
    expect(screen.queryByText("+50 XP")).toBeNull();
  });
});

describe("participações OUVIR no histórico", () => {
  const participacao = (id: string, situacao: "aprovada" | "pendente_validacao", data: string) => ({
    entrevista_id: id,
    instrumento: "gestores_publicos",
    autor_nome: "Ana Autora",
    situacao,
    pontos: situacao === "aprovada" ? 100 : 0,
    data,
  });

  it("exibe a participação aprovada como informação sem ação de abrir e sem duplicar XP", async () => {
    estado.participacoes = [participacao("00000000-0000-4000-8000-000000000001", "aprovada", "2026-12-12T12:00:00.000Z")];
    renderHistorico();
    const linha = await screen.findByRole("heading", { name: "Entrevista com Gestores Públicos, cadastrada por Ana Autora" });
    const item = linha.closest("li");
    const celula = (coluna: string) => item?.querySelector(`[data-coluna="${coluna}"]`)?.textContent;
    expect(celula("data")).toBe("12/12/2026");
    expect(celula("status")).toBe("Aprovada+100 XP");
    expect(item?.querySelectorAll("button, a")).toHaveLength(0);
    expect(item?.textContent?.match(/\+100 XP/g)).toHaveLength(1);
    expect(item?.textContent).toContain("Participação");
  });

  it("exibe participação pendente sem XP", async () => {
    estado.participacoes = [participacao("00000000-0000-4000-8000-000000000002", "pendente_validacao", "2026-12-12T12:00:00.000Z")];
    renderHistorico();
    const linha = await screen.findByRole("heading", { name: "Entrevista com Gestores Públicos, cadastrada por Ana Autora" });
    const item = linha.closest("li");
    expect(item?.querySelector('[data-coluna="data"]')?.textContent).toBe("12/12/2026");
    expect(item?.querySelector('[data-coluna="status"]')?.textContent).toBe("Em validação");
    expect(screen.queryByText("+100 XP")).toBeNull();
  });

  it("mistura participações e atividades em ordem decrescente de data", async () => {
    estado.atividades = [{ ...atividade("aprovada"), criadoEm: "2026-12-10T12:00:00.000Z" }];
    estado.participacoes = [participacao("00000000-0000-4000-8000-000000000003", "aprovada", "2026-12-15T12:00:00.000Z")];
    renderHistorico();
    await screen.findByText(/Entrevista com Gestores Públicos/);
    const linhas = Array.from(document.querySelectorAll("ul.divide-y > li"));
    expect(linhas[0]?.textContent).toContain("Entrevista com Gestores Públicos");
    expect(linhas[1]?.textContent).toContain("Reunião de articulação");
  });

  it("mostra o estado de carregamento enquanto aguarda a resposta", async () => {
    let resolver!: (itens: Record<string, unknown>[]) => void;
    participacoesRpc.mockImplementation(() => new Promise((resolve) => { resolver = resolve; }));
    renderHistorico();
    expect(screen.getByRole("status").textContent).toContain("Carregando participações");
    await act(async () => resolver([]));
  });

  it("mantém o erro técnico oculto e oferece nova tentativa", async () => {
    participacoesRpc.mockRejectedValueOnce(new Error("detalhe interno da RPC"));
    renderHistorico();
    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível carregar as participações.");
    expect(screen.queryByText(/detalhe interno da RPC/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(participacoesRpc).toHaveBeenCalledTimes(2));
  });

  it("não cria uma mensagem de lista vazia específica quando não há participações", async () => {
    estado.atividades = [atividade("aprovada")];
    renderHistorico();
    await waitFor(() => expect(participacoesRpc).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/Nenhuma participação/)).toBeNull();
    expect(screen.getByText("Reunião de articulação")).toBeTruthy();
  });
});
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: vi.fn(), limparRascunhosComArquivosPendentes: vi.fn(async () => ({ limpezaCompleta: true })) }));
