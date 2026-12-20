import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AtividadesRecentesAtuacao, ResumoMinhaAtuacao } from "@/components/jornada/MinhaAtuacao";
import { useAtuacaoConector } from "@/hooks/use-atuacao-conector";
import { consolidarAtuacaoConector, type EntrevistaAtuacao } from "@/data/atuacaoConector";
import type { AtividadeRegistrada, RegistroJornada } from "@/types";

const AUTOR = "maryana";
const OUTRO = "outro-conector";

const mocks = vi.hoisted(() => ({
  estado: {} as Record<string, unknown>,
  entrevistas: [] as unknown[],
  falharOuvir: false,
  chamadasOuvir: 0,
}));

vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => mocks.estado }));
vi.mock("@/lib/ouvir.functions", () => ({ listarEntrevistasOuvir: "listarEntrevistasOuvir" }));
vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => async () => {
    mocks.chamadasOuvir += 1;
    if (mocks.falharOuvir) throw new Error("falha");
    return mocks.entrevistas;
  },
}));

function atividade(id: string, status: AtividadeRegistrada["status"], extra: Partial<AtividadeRegistrada> = {}): AtividadeRegistrada {
  return {
    id, status, conectorId: AUTOR, tipoId: "reuniao", titulo: `Atividade ${id}`, data: "2026-12-01", criadoEm: "2026-12-01T10:00:00Z",
    descricao: "", local: "", atores: "", resultados: "", localizacao: "", municipio: "", missoesRelacionadas: [], ...extra,
  } as unknown as AtividadeRegistrada;
}

function registro(id: string, statusValidacao: string, titulo: string, criadoEm = "2026-12-02T10:00:00Z"): RegistroJornada {
  return { id, missaoId: "m", fonte: "ambientes_inovacao", titulo, descricao: "", data: criadoEm, local: "", atores: "", resultado: "", localizacao: "", statusValidacao, criadoEm } as RegistroJornada;
}

function entrevista(id: string, status: string, conector_id = AUTOR, instrumento = "gestores_publicos", quando = "2026-12-10T10:00:00Z"): EntrevistaAtuacao {
  return { id, conector_id, instrumento, status, criado_em: quando, atualizado_em: quando };
}

function configurar({ atividades = [], ambientes = [], suportes = [], entrevistas = [], teste = false, demonstrativo = false }: {
  atividades?: AtividadeRegistrada[]; ambientes?: RegistroJornada[]; suportes?: RegistroJornada[]; entrevistas?: EntrevistaAtuacao[]; teste?: boolean; demonstrativo?: boolean;
} = {}) {
  mocks.estado = {
    perfil: { perfil: "CONECTOR", userId: AUTOR, demonstrativo },
    abrangenciaGlobalTeste: teste,
    atividades,
    mapeamentosAmbienteDoAutor: ambientes,
    mapeamentosSuporteDoAutor: suportes,
  };
  mocks.entrevistas = entrevistas;
}

function Painel() {
  const atuacao = useAtuacaoConector();
  return <>
    <ResumoMinhaAtuacao registradas={atuacao.registradas} emAnalise={atuacao.emAnalise} aprovadas={atuacao.aprovadas} erroOuvir={atuacao.erroOuvir} />
    <AtividadesRecentesAtuacao registros={atuacao.registros} aoVerTodas={() => undefined} />
  </>;
}

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={cliente}><Painel /></QueryClientProvider>);
}

function contagem(rotulo: string) {
  const resumo = screen.getByRole("heading", { name: "Minha atuação" }).closest("section") as HTMLElement;
  const item = within(resumo).getByText(rotulo).parentElement as HTMLElement;
  return Number(within(item).getByText(/^\d+$/).textContent);
}

async function esperarContagens(registradas: number, emAnalise: number, aprovadas: number) {
  await waitFor(() => {
    expect(contagem("Atividades registradas")).toBe(registradas);
    expect(contagem("Em análise")).toBe(emAnalise);
    expect(contagem("Aprovadas")).toBe(aprovadas);
  });
}

afterEach(() => {
  cleanup();
  mocks.falharOuvir = false;
  mocks.chamadasOuvir = 0;
});

describe("Minha atuação — quatro fontes do próprio autor", () => {
  it("entrevista do Ouvir em validação: 1 registrada, 1 em análise, 0 aprovadas e uma linha recente", async () => {
    configurar({ entrevistas: [entrevista("e1", "pendente_validacao")] });
    renderizar();
    await esperarContagens(1, 1, 0);
    const linhas = within(screen.getByRole("list", { name: "Atividades recentes" })).getAllByRole("listitem");
    expect(linhas).toHaveLength(1);
    expect(linhas[0]!.textContent).toContain("Entrevista com Gestores Públicos");
    expect(linhas[0]!.textContent).toContain("Ouvir · Gestores Públicos");
    expect(linhas[0]!.textContent).toContain("Em análise");
    expect(linhas[0]!.textContent).toContain("10/12/2026");
    expect(screen.queryByText("Nenhuma atividade registrada ainda.")).toBeNull();
    expect(within(linhas[0]!).queryByRole("link")).toBeNull();
    expect(within(linhas[0]!).queryByRole("button")).toBeNull();
  });

  it("Ambiente e Suporte aprovados contam como registrados e aprovados", async () => {
    configurar({ ambientes: [registro("amb-1", "aprovado", "Hub Serra")], suportes: [registro("sup-1", "aprovado", "Incubadora")] });
    renderizar();
    await esperarContagens(2, 0, 2);
    const lista = screen.getByRole("list", { name: "Atividades recentes" });
    expect(lista.textContent).toContain("Hub Serra");
    expect(lista.textContent).toContain("Ambiente");
    expect(lista.textContent).toContain("Incubadora");
    expect(lista.textContent).toContain("Suporte");
  });

  it("ajustes solicitados contam só como registrados", async () => {
    configurar({
      atividades: [atividade("a1", "ajustes_solicitados")],
      ambientes: [registro("amb-1", "ajustes_solicitados", "Ambiente em ajuste")],
      entrevistas: [entrevista("e1", "ajustes_solicitados")],
    });
    renderizar();
    await esperarContagens(3, 0, 0);
  });

  it("rascunhos não contam em nenhuma fonte", async () => {
    configurar({
      atividades: [atividade("a1", "rascunho")],
      suportes: [registro("sup-1", "rascunho", "Suporte rascunho")],
      entrevistas: [entrevista("e1", "rascunho")],
    });
    renderizar();
    await esperarContagens(0, 0, 0);
    expect(screen.getByText("Nenhuma atividade registrada ainda.")).toBeTruthy();
  });

  it("participação em registro de outro autor não conta", async () => {
    configurar({
      atividades: [atividade("a-outro", "aprovada", { conectorId: OUTRO, conectorParticipanteId: AUTOR, participantesAdicionaisIds: [AUTOR] } as Partial<AtividadeRegistrada>)],
      entrevistas: [entrevista("e-outro", "aprovada", OUTRO)],
    });
    renderizar();
    await esperarContagens(0, 0, 0);
  });

  it("não duplica registros repetidos nas fontes", async () => {
    configurar({
      atividades: [atividade("a1", "aprovada"), atividade("a1", "aprovada")],
      ambientes: [registro("amb-1", "em_validacao", "Hub"), registro("amb-1", "em_validacao", "Hub")],
      entrevistas: [entrevista("e1", "pendente_validacao"), entrevista("e1", "pendente_validacao")],
    });
    renderizar();
    await esperarContagens(3, 2, 1);
    expect(within(screen.getByRole("list", { name: "Atividades recentes" })).getAllByRole("listitem")).toHaveLength(3);
  });

  it("conta de teste fica com zero e não consulta o Ouvir", async () => {
    configurar({ teste: true, atividades: [atividade("a1", "aprovada")], entrevistas: [entrevista("e1", "pendente_validacao")] });
    renderizar();
    await esperarContagens(0, 0, 0);
    expect(mocks.chamadasOuvir).toBe(0);
  });

  it("perfil demonstrativo fica com zero", async () => {
    configurar({ demonstrativo: true, atividades: [atividade("a1", "aprovada")], entrevistas: [entrevista("e1", "aprovada")] });
    renderizar();
    await esperarContagens(0, 0, 0);
  });

  it("falha ao carregar o Ouvir mantém as demais fontes e avisa", async () => {
    mocks.falharOuvir = true;
    configurar({ atividades: [atividade("a1", "em_validacao")] });
    renderizar();
    await screen.findByText(/Não foi possível carregar as entrevistas do Ouvir/);
    await esperarContagens(1, 1, 0);
  });
});

describe("consolidarAtuacaoConector", () => {
  it("ordena pelos mais recentes e ignora atividades demonstrativas", () => {
    const resultado = consolidarAtuacaoConector({
      autorId: AUTOR,
      atividades: [atividade("antiga", "aprovada", { criadoEm: "2026-11-01T10:00:00Z" }), atividade("demo", "aprovada", { demonstrativo: true })],
      ambientes: [registro("amb", "em_validacao", "Hub", "2026-12-05T10:00:00Z")],
      suportes: [],
      entrevistas: [entrevista("e1", "aprovada", AUTOR, "setor_produtivo", "2026-12-15T10:00:00Z")],
    });
    expect(resultado.registros.map(({ chave }) => chave)).toEqual(["ouvir:e1", "ambiente:amb", "atividade:antiga"]);
    expect(resultado).toMatchObject({ registradas: 3, emAnalise: 1, aprovadas: 2, ajustes: 0 });
  });
});
