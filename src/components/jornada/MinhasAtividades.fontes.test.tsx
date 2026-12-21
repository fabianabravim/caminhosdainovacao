import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { COLUNAS_ATIVIDADES, GRADE_COLUNAS_ATIVIDADES, MinhasAtividades } from "./MinhasAtividades";
import type { AtividadeRegistrada, RegistroJornada } from "@/types";

const estado = vi.hoisted(() => ({
  atividades: [] as AtividadeRegistrada[],
  ambientes: [] as RegistroJornada[],
  suportes: [] as RegistroJornada[],
  entrevistas: [] as Record<string, unknown>[],
  participacoes: [] as Record<string, unknown>[],
  demonstrativo: false,
  teste: false,
}));
const abrir = vi.hoisted(() => vi.fn());
const entrevistasRpc = vi.hoisted(() => vi.fn(async () => estado.entrevistas));
const participacoesRpc = vi.hoisted(() => vi.fn(async () => estado.participacoes));

vi.mock("@/context/meuNucleoBase", () => ({
  useMeuNucleo: () => ({
    atividades: estado.atividades, atividadesCompartilhadas: [],
    mapeamentosAmbienteDoAutor: estado.ambientes, mapeamentosSuporteDoAutor: estado.suportes,
    perfil: { userId: "conector-1", perfil: "CONECTOR", demonstrativo: estado.demonstrativo },
    abrangenciaGlobalTeste: estado.teste,
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, search, children, className }: { to: string; search?: { instrumento?: string }; children: ReactNode; className?: string }) => (
    <a href={`${to}${search?.instrumento ? `?instrumento=${search.instrumento}` : ""}`} className={className}>{children}</a>
  ),
}));
vi.mock("@/components/jornada/registroAtividadeBase", () => ({ useRegistroAtividade: () => ({ abrir }) }));
vi.mock("@/components/jornada/EvidenciasFotograficas", () => ({ ConsultarEvidenciasFotograficas: () => null }));
vi.mock("@/components/jornada/ParticipantesAtividade", () => ({ DetalhesParticipantesAtividade: () => null }));
vi.mock("@/components/jornada/FormularioMapeamentoOportunidadesLacunas", () => ({ RespostasMapeamentoOportunidadesLacunas: () => null }));
vi.mock("@/components/jornada/FormularioArticulacoesRealizadas", () => ({ RespostasArticulacao: () => null }));
vi.mock("@/components/jornada/CancelarRascunho", () => ({ CancelarRascunho: () => null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/ouvir.functions", () => ({ listarMinhasParticipacoesOuvir: participacoesRpc, listarEntrevistasOuvir: entrevistasRpc }));

afterEach(() => {
  cleanup();
  Object.assign(estado, { atividades: [], ambientes: [], suportes: [], entrevistas: [], participacoes: [], demonstrativo: false, teste: false });
  abrir.mockClear();
  entrevistasRpc.mockClear();
});

function atividade(id: string, status: AtividadeRegistrada["status"], criadoEm: string, extra: Partial<AtividadeRegistrada> = {}): AtividadeRegistrada {
  return {
    id, conectorId: "conector-1", tipoId: "mapeamento_oportunidades", missaoId: "des-mapeamento-oportunidades",
    fonteContribuicao: "mapeamento_oportunidades", status, criadoEm, data: criadoEm.slice(0, 10), municipio: "Serra",
    local: "", titulo: `Atividade ${id}`, descricao: "", atores: "", resultados: "", observacoes: "", localizacao: "",
    missoesRelacionadas: [], ...extra,
  };
}

function registro(id: string, status: string, criadoEm: string, titulo: string): RegistroJornada {
  return {
    id, missaoId: "m", fonte: "ambientes" as RegistroJornada["fonte"], titulo, descricao: "", data: "", local: "", atores: "",
    resultado: "", localizacao: "", municipio: "Cariacica", statusValidacao: status as RegistroJornada["statusValidacao"], criadoEm,
  };
}

function cenarioCompleto() {
  estado.atividades = [
    atividade("opo", "aprovada", "2026-12-01T12:00:00.000Z"),
    atividade("rasc", "rascunho", "2026-12-07T12:00:00.000Z"),
  ];
  estado.ambientes = [registro("mapeamento-ambiente-1", "em_validacao", "2026-12-02T12:00:00.000Z", "Hub de Cariacica")];
  estado.suportes = [registro("mapeamento-suporte-1", "ajustes_solicitados", "2026-12-03T12:00:00.000Z", "Incubadora local")];
  estado.entrevistas = [{ id: "ent-1", conector_id: "conector-1", instrumento: "setor_produtivo", status: "pendente_validacao", criado_em: "2026-12-04T12:00:00.000Z", atualizado_em: "2026-12-04T12:00:00.000Z", resposta: { identificacao: { municipio_sede: "Viana" } } }];
  estado.participacoes = [{ entrevista_id: "ent-outro", instrumento: "inovadores", autor_nome: "Ana", situacao: "aprovada", pontos: 30, data: "2026-12-05T12:00:00.000Z" }];
}

function renderizar() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><MinhasAtividades /></QueryClientProvider>);
}

const fontesVisiveis = (container: HTMLElement) => [...container.querySelectorAll("[data-fonte-item]")].map((el) => el.getAttribute("data-fonte-item"));
const filtro = (nome: string) => screen.getByRole("button", { name: nome });

describe("aba Atividades: cinco fontes", () => {
  it("lista um item por fonte em Todas, em ordem decrescente de data e com rótulo da fonte", async () => {
    cenarioCompleto();
    const { container } = renderizar();
    await waitFor(() => expect(fontesVisiveis(container)).toHaveLength(6));
    expect(fontesVisiveis(container)).toEqual(["atividade", "participacao_ouvir", "ouvir", "suporte", "ambiente", "atividade"]);
    expect([...container.querySelectorAll("[data-rotulo-fonte]")].map((el) => el.textContent)).toEqual([
      "Oportunidade", "Participação — Ouvir", "Escuta — Ouvir", "Mapeamento de suporte", "Ambiente de inovação", "Oportunidade",
    ]);
    expect(screen.getByText("Entrevista com Setor Produtivo")).toBeTruthy();
    expect(screen.getByText("Viana")).toBeTruthy();
  });

  it("usa o mesmo estilo de selo de situação e oferece 'Abrir em' sem prometer o registro específico", async () => {
    cenarioCompleto();
    const { container } = renderizar();
    await screen.findByText("Entrevista com Setor Produtivo");
    const link = (nome: string) => screen.getByRole("link", { name: nome }).getAttribute("href");
    expect(link("Abrir em Ambientes de inovação")).toBe("/mapeamento-ambiente");
    expect(link("Abrir em Mapeamento de suporte")).toBe("/mapeamento-suporte");
    expect(link("Abrir em Ouvir")).toBe("/ouvir?instrumento=setor_produtivo");
    const ambiente = container.querySelector('[data-fonte-item="ambiente"]')!;
    expect(ambiente.textContent).toContain("Em validação");
    expect(ambiente.querySelector("span.rounded-full")?.className).toContain("border");
    expect(screen.queryByRole("link", { name: /Abrir em .*registro/ })).toBeNull();
  });

  it("atividades continuam abrindo no modal (Continuar rascunho)", async () => {
    cenarioCompleto();
    renderizar();
    fireEvent.click(await screen.findByRole("button", { name: "Continuar rascunho" }));
    expect(abrir).toHaveBeenCalledWith({ rascunho: expect.objectContaining({ id: "rasc" }) });
  });

  it("cada filtro mostra só a sua situação; rascunho só em Todas", async () => {
    cenarioCompleto();
    const { container } = renderizar();
    await waitFor(() => expect(fontesVisiveis(container)).toHaveLength(6));

    fireEvent.click(filtro("Em validação"));
    expect(fontesVisiveis(container)).toEqual(["ouvir", "ambiente"]);
    expect(filtro("Em validação").getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(filtro("Aprovadas"));
    expect(fontesVisiveis(container)).toEqual(["participacao_ouvir", "atividade"]);

    fireEvent.click(filtro("Ajustes solicitados"));
    expect(fontesVisiveis(container)).toEqual(["suporte"]);

    fireEvent.click(filtro("Todas"));
    expect(screen.getByText("Atividade rasc")).toBeTruthy();
  });

  it("filtros têm área de toque de 44px", () => {
    renderizar();
    for (const nome of ["Todas", "Em validação", "Aprovadas", "Ajustes solicitados"]) expect(filtro(nome).className).toContain("min-h-11");
  });

  it.each([
    ["Em validação", "Nenhum registro em validação."],
    ["Aprovadas", "Nenhum registro aprovado."],
    ["Ajustes solicitados", "Nenhum registro com ajustes solicitados."],
  ])("estado vazio próprio em %s", async (nome, vazio) => {
    estado.atividades = [atividade("rasc", "rascunho", "2026-12-07T12:00:00.000Z")];
    renderizar();
    await screen.findByText("Atividade rasc");
    await waitFor(() => expect(screen.queryByText(/Carregando/)).toBeNull());
    fireEvent.click(filtro(nome));
    expect(screen.getByText(vazio)).toBeTruthy();
  });

  it("perfil demonstrativo: Ambientes, Suporte e Ouvir próprios ficam fora e a lista do Ouvir não é consultada", async () => {
    cenarioCompleto();
    estado.demonstrativo = true;
    const { container } = renderizar();
    await screen.findByText(/cadastrada por Ana/);
    expect(fontesVisiveis(container)).toEqual(["atividade", "participacao_ouvir", "atividade"]);
    expect(entrevistasRpc).not.toHaveBeenCalled();
  });
});

describe("aba Atividades: tabela no desktop, cartão abaixo de lg", () => {
  const ordemColunas = ["data", "tipo", "titulo", "municipio", "status", "missao", "acoes"];
  const celulas = (linha: Element) => [...linha.querySelectorAll(':scope > [role="cell"]')];
  const valor = (linha: Element, coluna: string) =>
    (linha.querySelector(`:scope > [data-coluna="${coluna}"]`)?.textContent ?? "").replace(/^(Município|Missão):/, "");

  it("cabeçalho e linhas usam a mesma constante de grade, com colunas na ordem e 'Ações' só para leitores de tela", async () => {
    window.innerWidth = 1280;
    cenarioCompleto();
    const { container } = renderizar();
    await waitFor(() => expect(fontesVisiveis(container)).toHaveLength(6));

    expect(GRADE_COLUNAS_ATIVIDADES.startsWith("lg:grid-cols-[")).toBe(true);
    const tabela = screen.getByRole("table", { name: "Minhas atividades" });
    const cabecalho = tabela.querySelector("[data-cabecalho-atividades]")!;
    expect(cabecalho.getAttribute("role")).toBe("row");
    expect(cabecalho.className.split(/\s+/)).toContain(GRADE_COLUNAS_ATIVIDADES);
    const titulos = [...cabecalho.querySelectorAll('[role="columnheader"]')];
    expect(titulos.map((t) => t.textContent)).toEqual(COLUNAS_ATIVIDADES.map((c) => c.rotulo));
    expect(titulos.map((t) => t.textContent)).toEqual(["Data", "Tipo", "Título", "Município", "Status", "Missão relacionada", "Ações"]);
    expect(titulos.at(-1)!.className).toBe("sr-only");

    const linhas = [...tabela.querySelectorAll('li[role="row"]')];
    expect(linhas).toHaveLength(6);
    for (const linha of linhas) {
      expect(linha.className.split(/\s+/)).toContain(GRADE_COLUNAS_ATIVIDADES);
      expect(celulas(linha).map((c) => c.getAttribute("data-coluna")).slice(0, 7)).toEqual(ordemColunas);
    }
  });

  it("cada valor fica na célula da sua coluna (Ouvir, Ambiente, Suporte e atividade)", async () => {
    cenarioCompleto();
    const { container } = renderizar();
    await waitFor(() => expect(fontesVisiveis(container)).toHaveLength(6));
    const linha = (fonte: string) => container.querySelector(`li[data-fonte-item="${fonte}"]`)!;

    const ouvir = linha("ouvir");
    expect(valor(ouvir, "data")).toBe("04/12/2026");
    expect(valor(ouvir, "tipo")).toBe("Escuta — Ouvir");
    expect(valor(ouvir, "titulo")).toBe("Entrevista com Setor Produtivo");
    expect(valor(ouvir, "municipio")).toBe("Viana");
    expect(valor(ouvir, "status")).toBe("Em validação");
    expect(valor(ouvir, "missao")).toMatch(/^O — Ouvir/);
    expect(valor(ouvir, "acoes")).toBe("Abrir em Ouvir ");

    const ambiente = linha("ambiente");
    expect(valor(ambiente, "data")).toBe("02/12/2026");
    expect(valor(ambiente, "tipo")).toBe("Ambiente de inovação");
    expect(valor(ambiente, "municipio")).toBe("Cariacica");
    expect(valor(ambiente, "missao")).toMatch(/^R — Reconhecer/);

    expect(valor(linha("suporte"), "status")).toBe("Ajustes solicitados");
    expect(valor(linha("suporte"), "missao")).toMatch(/^R — Reconhecer/);

    const oportunidade = container.querySelector('li[data-fonte-item="atividade"]:last-child')!;
    expect(valor(oportunidade, "data")).toBe("01/12/2026");
    expect(oportunidade.querySelector('[data-coluna="tipo"] [data-rotulo-fonte]')?.textContent).toBe("Oportunidade");
    expect(valor(oportunidade, "titulo")).toBe("Atividade opo");
    expect(valor(oportunidade, "status")).toBe("Aprovada");
    expect(valor(oportunidade, "missao")).toMatch(/^T — Traduzir/);
  });

  it("município e missão vazios mostram —, nunca célula vazia", async () => {
    estado.atividades = [atividade("sem", "aprovada", "2026-12-01T12:00:00.000Z", { municipio: "", missaoId: undefined, missoesRelacionadas: [] })];
    const { container } = renderizar();
    await screen.findByText("Atividade sem");
    const linha = container.querySelector('li[role="row"]')!;
    expect(valor(linha, "municipio")).toBe("—");
    expect(valor(linha, "missao")).toBe("—");
  });

  it("abaixo de lg é cartão: cabeçalho oculto, status no alto à direita, rótulos pequenos e título que quebra em até 2 linhas no desktop", async () => {
    window.innerWidth = 375;
    cenarioCompleto();
    const { container } = renderizar();
    await waitFor(() => expect(fontesVisiveis(container)).toHaveLength(6));

    const grupoCabecalho = container.querySelector("[data-cabecalho-atividades]")!.parentElement!;
    expect(grupoCabecalho.className.split(/\s+/)).toEqual(expect.arrayContaining(["hidden", "lg:block"]));
    const linha = container.querySelector('li[data-fonte-item="ouvir"]')!;
    expect(linha.className.split(/\s+/)).toEqual(expect.arrayContaining(["grid", "grid-cols-[minmax(0,1fr)_auto]", "min-w-0"]));
    const status = linha.querySelector('[data-coluna="status"]')!;
    expect(status.className.split(/\s+/)).toEqual(expect.arrayContaining(["col-start-2", "row-start-1", "lg:col-start-auto", "lg:row-start-auto"]));
    for (const coluna of ["municipio", "missao"]) {
      const rotulo = linha.querySelector(`[data-coluna="${coluna}"] > span.lg\\:hidden`);
      expect(rotulo?.textContent).toBe(coluna === "municipio" ? "Município:" : "Missão:");
    }
    expect(linha.querySelector("h4")!.className).toContain("lg:line-clamp-2");
    expect(linha.querySelector("h4")!.className).toContain("[overflow-wrap:anywhere]");
  });

  it("o botão de abrir tem alvo de 44px e fica na coluna de ações", async () => {
    cenarioCompleto();
    renderizar();
    const link = await screen.findByRole("link", { name: "Abrir em Ouvir" });
    expect(link.closest('[role="cell"]')?.getAttribute("data-coluna")).toBe("acoes");
    expect(link.className).toContain("min-h-11");
    const continuar = screen.getByRole("button", { name: "Continuar rascunho" });
    expect(continuar.closest('[role="cell"]')?.getAttribute("data-coluna")).toBe("acoes");
    expect(continuar.className).toContain("min-h-11");
  });
});
