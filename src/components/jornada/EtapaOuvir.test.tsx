import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { EtapaOuvir } from "@/components/jornada/EtapaOuvir";
import { MissoesTerritorio } from "@/components/jornada/MissoesTerritorio";

const mocks = vi.hoisted(() => ({
  perfil: { perfil: "CONECTOR", userId: "conector-teste", nucleoId: "serra" as string | null },
  abrangenciaGlobalTeste: false,
  entrevistas: [] as Array<Record<string, unknown>>,
  limpezasPendentes: [] as Array<{ entrevista_id: string }>,
  consultaErro: null as Error | null,
  invalidarConsultas: vi.fn(),
  cancelarRascunho: vi.fn(),
}));

vi.mock("@/context/meuNucleoBase", () => ({
  useMeuNucleo: () => ({ perfil: mocks.perfil, abrangenciaGlobalTeste: mocks.abrangenciaGlobalTeste, missoesPorMovimento: () => [] }),
}));
vi.mock("@/components/jornada/registroAtividadeBase", () => ({ useRegistroAtividade: () => ({ abrirMissao: vi.fn() }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, hash, search, children, ...props }: { to: string; hash?: string; search?: Record<string, string>; children: ReactNode; [key: string]: unknown }) => {
    const query = search ? `?${new URLSearchParams(search).toString()}` : "";
    return createElement("a", { href: `${to}${query}${hash ? `#${hash}` : ""}`, ...props }, children);
  },
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({ data: queryKey[0] === "ouvir-limpezas-pendentes" ? mocks.limpezasPendentes : mocks.entrevistas, isLoading: false, error: mocks.consultaErro }),
  useQueryClient: () => ({ invalidateQueries: mocks.invalidarConsultas }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (serverFn: unknown) => serverFn === "cancelarRascunhoOuvir" ? mocks.cancelarRascunho : serverFn === "listarLimpezasPendentesOuvir" ? vi.fn(async () => mocks.limpezasPendentes) : vi.fn() }));
vi.mock("@/lib/ouvir.functions", () => ({ listarEntrevistasOuvir: vi.fn(), cancelarRascunhoOuvir: "cancelarRascunhoOuvir", listarLimpezasPendentesOuvir: "listarLimpezasPendentesOuvir" }));
vi.mock("@/components/jornada/FormularioGestoresPublicos", () => ({ FormularioGestoresPublicos: (props: any) => createElement("div", { "data-testid": "formulario-gestores", "data-entrevista-id": props.entrevista?.id ?? "", "data-identificacao": JSON.stringify(props.entrevista?.resposta.identificacao ?? {}), "data-respostas": JSON.stringify(props.entrevista?.resposta.respostas ?? {}), "data-caderno": props.entrevista?.resposta.caderno_campo ?? "" }, createElement("button", { onClick: props.onCancel }, "Voltar ao instrumento")) }));
vi.mock("@/components/jornada/FormularioSetorProdutivo", () => ({ FormularioSetorProdutivo: (props: any) => createElement("div", { "data-testid": "formulario-setor", "data-entrevista-id": props.entrevista?.id ?? "" }, createElement("button", { onClick: props.onCancel }, "Voltar ao instrumento")) }));
vi.mock("@/components/jornada/FormularioInstituicoesPesquisa", () => ({ FormularioInstituicoesPesquisa: (props: any) => createElement("div", { "data-testid": "formulario-instituicoes", "data-entrevista-id": props.entrevista?.id ?? "" }, createElement("button", { onClick: props.onCancel }, "Voltar ao instrumento")) }));
vi.mock("@/components/jornada/FormularioInovadores", () => ({ FormularioInovadores: (props: any) => createElement("div", { "data-testid": "formulario-inovadores", "data-entrevista-id": props.entrevista?.id ?? "", "data-identificacao": JSON.stringify(props.entrevista?.resposta.identificacao ?? {}), "data-respostas": JSON.stringify(props.entrevista?.resposta.respostas ?? {}), "data-caderno": props.entrevista?.resposta.caderno_campo ?? "" }, createElement("button", { onClick: props.onCancel }, "Voltar ao instrumento")) }));
vi.mock("@/components/jornada/RelatorioEntrevistaOuvir", () => ({ RelatorioEntrevistaOuvir: () => null }));

afterEach(() => {
  cleanup();
  mocks.perfil.nucleoId = "serra";
  mocks.perfil.perfil = "CONECTOR";
  mocks.abrangenciaGlobalTeste = false;
  mocks.entrevistas = [];
  mocks.limpezasPendentes = [];
  mocks.consultaErro = null;
  mocks.invalidarConsultas.mockReset();
  mocks.cancelarRascunho.mockReset().mockImplementation(async ({ data }: { data: { entrevistaId: string } }) => {
    mocks.entrevistas = mocks.entrevistas.filter((registro) => registro["id"] !== data.entrevistaId);
    mocks.limpezasPendentes = mocks.limpezasPendentes.filter(({ entrevista_id }) => entrevista_id !== data.entrevistaId);
    return { ok: true, anexoRemovido: true, limpezaConfirmada: true };
  });
});

function entrevista(id: string, instrumento: string, status = "rascunho", conectorId = "conector-teste") {
  return {
    id,
    conector_id: conectorId,
    nucleo_id: "serra",
    instrumento,
    status,
    versao_atual: 1,
    criado_em: "2026-12-14T12:00:00Z",
    atualizado_em: "2026-12-14T12:00:00Z",
    resposta: {
      id: `resposta-${id}`,
      entrevista_id: id,
      versao: 1,
      versao_instrumento: "1.0",
      identificacao: { entrevistado: `Pessoa ${id}`, municipio: "Vitória", forma_realizacao: "individual", responsavel_1_id: "conector-teste", responsavel_1_nome: "Conector Responsável" },
      respostas: { q1: `Resposta ${id}` },
      caderno_campo: `Nota ${id}`,
      status,
      enviado_em: null,
      criado_em: "2026-12-14T12:00:00Z",
    },
    historicoRespostas: [],
    avaliacoes: [],
  };
}

describe("cartões dos instrumentos OUVIR", () => {
  it("permite que a conta de teste abra os instrumentos sem vínculo territorial e sem XP oficial", () => {
    mocks.perfil.nucleoId = null;
    mocks.abrangenciaGlobalTeste = true;
    render(<EtapaOuvir compacta />);

    expect(screen.getAllByText("Teste")).toHaveLength(4);
    expect(screen.queryByText("+100 XP")).toBeNull();
    const iniciar = screen.getAllByRole("button", { name: "Iniciar questionário" });
    expect(iniciar.every((botao) => !(botao as HTMLButtonElement).disabled)).toBe(true);
    const inovadores = screen.getByRole("heading", { name: "Inovadores" }).closest("article");
    fireEvent.click(within(inovadores as HTMLElement).getByRole("button", { name: "Iniciar questionário" }));
    expect(screen.getByTestId("formulario-inovadores")).toBeTruthy();
  });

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
    const botoes = screen.getAllByRole("button", { name: "Iniciar questionário" });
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
    const iniciar = within(cartao as HTMLElement).getByRole("button", { name: "Iniciar questionário" });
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

  it("oferece somente iniciar questionário quando o usuário não tem rascunhos", () => {
    mocks.entrevistas = [entrevista("aprovada-propria", "inovadores", "aprovada")];
    render(<EtapaOuvir compacta />);
    const cartao = screen.getByRole("heading", { name: "Inovadores" }).closest("article")!;
    expect(within(cartao).getByRole("button", { name: "Iniciar questionário" })).toBeTruthy();
    expect(within(cartao).queryByRole("button", { name: "Continuar rascunho" })).toBeNull();
    expect(within(cartao).queryByRole("button", { name: /Ver rascunhos/ })).toBeNull();
  });

  it("retoma um rascunho próprio com o mesmo ID, identificação, respostas e caderno, mantendo a opção de novo", () => {
    mocks.entrevistas = [
      entrevista("rascunho-alheio", "inovadores", "rascunho", "outro-conector"),
      entrevista("rascunho-proprio", "inovadores", "rascunho"),
    ];
    render(<EtapaOuvir compacta />);
    const cartao = screen.getByRole("heading", { name: "Inovadores" }).closest("article")!;
    fireEvent.click(within(cartao).getByRole("button", { name: "Continuar rascunho" }));

    const formulario = screen.getByTestId("formulario-inovadores");
    expect(formulario.getAttribute("data-entrevista-id")).toBe("rascunho-proprio");
    expect(formulario.getAttribute("data-identificacao")).toContain("Pessoa rascunho-proprio");
    expect(formulario.getAttribute("data-identificacao")).toContain("Conector Responsável");
    expect(formulario.getAttribute("data-respostas")).toContain("Resposta rascunho-proprio");
    expect(formulario.getAttribute("data-caderno")).toBe("Nota rascunho-proprio");
  });

  it.each([
    ["Gestores Públicos", "gestores_publicos", "formulario-gestores"],
    ["Setor Produtivo", "setor_produtivo", "formulario-setor"],
    ["Instituições de Pesquisa e Inovação", "instituicoes_pesquisa_inovacao", "formulario-instituicoes"],
    ["Inovadores", "inovadores", "formulario-inovadores"],
  ])("retoma o card de %s no formulário correspondente", (titulo, instrumento, testId) => {
    mocks.entrevistas = [entrevista(`rascunho-${instrumento}`, instrumento, "ajustes_solicitados")];
    render(<EtapaOuvir compacta />);
    const cartao = screen.getByRole("heading", { name: titulo }).closest("article")!;
    fireEvent.click(within(cartao).getByRole("button", { name: "Continuar rascunho" }));
    expect(screen.getByTestId(testId).getAttribute("data-entrevista-id")).toBe(`rascunho-${instrumento}`);
  });

  it("lista dois rascunhos próprios do instrumento e oferece iniciar outro sem selecionar um existente", () => {
    mocks.entrevistas = [
      entrevista("rascunho-1", "gestores_publicos", "rascunho"),
      entrevista("ajustes-2", "gestores_publicos", "ajustes_solicitados"),
      entrevista("outro-instrumento", "inovadores", "rascunho"),
      entrevista("rascunho-alheio", "gestores_publicos", "rascunho", "outro-conector"),
    ];
    render(<EtapaOuvir compacta />);
    const cartao = screen.getByRole("heading", { name: "Gestores Públicos" }).closest("article")!;
    expect(within(cartao).getByRole("link", { name: "Ver rascunhos (2)" }).getAttribute("href")).toBe("/ouvir?instrumento=gestores_publicos#entrevistas-registradas");
    fireEvent.click(within(cartao).getByRole("button", { name: "Iniciar novo questionário" }));
    expect(screen.getByTestId("formulario-gestores").getAttribute("data-entrevista-id")).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao instrumento" }));
    expect(within(cartao).getByRole("link", { name: "Ver rascunhos (2)" })).toBeTruthy();
  });

  it("rola até a lista e destaca temporariamente todos os rascunhos do instrumento escolhido", () => {
    mocks.entrevistas = [
      entrevista("gestores-1", "gestores_publicos"),
      entrevista("gestores-2", "gestores_publicos", "ajustes_solicitados"),
      entrevista("inovadores-1", "inovadores"),
      entrevista("gestores-aprovada", "gestores_publicos", "aprovada"),
    ];
    const scrollIntoView = vi.fn();
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
    try {
      render(<EtapaOuvir />);
      const cartao = screen.getByRole("heading", { name: "Gestores Públicos" }).closest("article")!;
      fireEvent.click(within(cartao).getByRole("button", { name: "Ver rascunhos (2)" }));

      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
      expect(screen.getByRole("status").textContent).toContain("Gestores Públicos");
      expect(document.getElementById("entrevistas-registradas")).toBeTruthy();
      expect(document.getElementById("entrevista-gestores-1")?.getAttribute("data-rascunho-destacado")).toBe("true");
      expect(document.getElementById("entrevista-gestores-2")?.getAttribute("data-rascunho-destacado")).toBe("true");
      expect(document.getElementById("entrevista-inovadores-1")?.hasAttribute("data-rascunho-destacado")).toBe(false);
      expect(document.getElementById("entrevista-gestores-aprovada")?.hasAttribute("data-rascunho-destacado")).toBe(false);
    } finally {
      if (originalScrollIntoView) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: originalScrollIntoView });
      else delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    }
  });

  it("mostra orientação coerente com Conector, Conector Teste e Coordenação", () => {
    mocks.perfil.perfil = "CONECTOR";
    mocks.abrangenciaGlobalTeste = false;
    const { unmount } = render(<EtapaOuvir />);
    expect(screen.getByText(/A lista segue as permissões da sua conta/)).toBeTruthy();
    expect(screen.queryByText(/A Coordenação acessa os registros/)).toBeNull();
    unmount();

    mocks.perfil.nucleoId = null;
    mocks.abrangenciaGlobalTeste = true;
    const teste = render(<EtapaOuvir />);
    expect(screen.getByText(/Conta de teste Conector sem vínculo com Núcleo/)).toBeTruthy();
    teste.unmount();

    mocks.perfil.perfil = "COORDENACAO";
    const coordenacao = render(<EtapaOuvir />);
    expect(screen.getByText(/A Coordenação acessa os registros conforme as permissões do Núcleo/)).toBeTruthy();
  });

  it("retoma individualmente cada entrevista correspondente na lista", () => {
    mocks.entrevistas = [entrevista("gestores-1", "gestores_publicos"), entrevista("gestores-2", "gestores_publicos")];
    render(<EtapaOuvir />);
    fireEvent.click(within(document.getElementById("entrevista-gestores-1")!).getByRole("button", { name: "Continuar preenchimento" }));
    expect(screen.getByTestId("formulario-gestores").getAttribute("data-entrevista-id")).toBe("gestores-1");

    cleanup();
    render(<EtapaOuvir />);
    fireEvent.click(within(document.getElementById("entrevista-gestores-2")!).getByRole("button", { name: "Continuar preenchimento" }));
    expect(screen.getByTestId("formulario-gestores").getAttribute("data-entrevista-id")).toBe("gestores-2");
  });

  it("solicita confirmação antes de cancelar e permite voltar sem excluir", async () => {
    mocks.entrevistas = [entrevista("rascunho-proprio", "gestores_publicos")];
    render(<EtapaOuvir />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar rascunho" }));

    expect(screen.getByText("Tem certeza de que deseja cancelar esta entrevista? Essa ação excluirá o rascunho e suas respostas salvas. Não será possível recuperá-lo.")).toBeTruthy();
    expect(mocks.cancelarRascunho).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(mocks.cancelarRascunho).not.toHaveBeenCalled();
    expect(document.getElementById("entrevista-rascunho-proprio")).toBeTruthy();
  });

  it("cancela somente o rascunho confirmado e atualiza a contagem sem afetar outros registros", async () => {
    mocks.entrevistas = [
      entrevista("rascunho-alvo", "gestores_publicos"),
      entrevista("rascunho-preservado", "gestores_publicos"),
      entrevista("outro-instrumento", "inovadores"),
      entrevista("entrevista-enviada", "gestores_publicos", "pendente_validacao"),
      entrevista("rascunho-alheio", "gestores_publicos", "rascunho", "outro-conector"),
    ];
    render(<EtapaOuvir />);
    expect(screen.getByText("Rascunhos: 2")).toBeTruthy();

    const artigoAlvo = document.getElementById("entrevista-rascunho-alvo")!;
    fireEvent.click(within(artigoAlvo).getByRole("button", { name: "Cancelar rascunho" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));

    await waitFor(() => expect(mocks.cancelarRascunho).toHaveBeenCalledWith({ data: { entrevistaId: "rascunho-alvo" } }));
    await waitFor(() => expect(document.getElementById("entrevista-rascunho-alvo")).toBeNull());
    expect(screen.getAllByText("Rascunhos: 1")).toHaveLength(2);
    expect(document.getElementById("entrevista-rascunho-preservado")).toBeTruthy();
    expect(document.getElementById("entrevista-outro-instrumento")).toBeTruthy();
    expect(document.getElementById("entrevista-entrevista-enviada")).toBeTruthy();
    expect(document.getElementById("entrevista-rascunho-alheio")).toBeTruthy();
    expect(mocks.invalidarConsultas).toHaveBeenCalledWith({ queryKey: ["entrevistas-ouvir"] });
  });

  it("não oferece cancelar rascunho para outro usuário, ajustes solicitados ou entrevista enviada/aprovada", () => {
    mocks.entrevistas = [
      entrevista("ajustes", "gestores_publicos", "ajustes_solicitados"),
      entrevista("pendente", "gestores_publicos", "pendente_validacao"),
      entrevista("aprovada", "gestores_publicos", "aprovada"),
      entrevista("rascunho-alheio", "gestores_publicos", "rascunho", "outro-conector"),
    ];
    render(<EtapaOuvir />);
    expect(screen.queryAllByRole("button", { name: "Cancelar rascunho" })).toHaveLength(0);

    cleanup();
    mocks.entrevistas = [entrevista("rascunho-proprio", "gestores_publicos")];
    mocks.perfil.perfil = "COORDENACAO";
    render(<EtapaOuvir />);
    expect(screen.queryAllByRole("button", { name: "Cancelar rascunho" })).toHaveLength(0);
  });

  it("retorna o card a Iniciar questionário quando o último rascunho é cancelado", async () => {
    mocks.entrevistas = [entrevista("ultimo-rascunho", "gestores_publicos")];
    render(<EtapaOuvir />);
    fireEvent.click(within(document.getElementById("entrevista-ultimo-rascunho")!).getByRole("button", { name: "Cancelar rascunho" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));

    await waitFor(() => expect(document.getElementById("entrevista-ultimo-rascunho")).toBeNull());
    const card = screen.getByRole("heading", { name: "Gestores Públicos" }).closest("article")!;
    expect(within(card).getByText("Nenhuma entrevista iniciada")).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Iniciar questionário" })).toBeTruthy();
  });

  it("mantém a limpeza do termo pendente visível e permite repetir após cancelar o rascunho", async () => {
    mocks.entrevistas = [entrevista("termo-pendente", "gestores_publicos")];
    mocks.cancelarRascunho.mockImplementationOnce(async ({ data }: { data: { entrevistaId: string } }) => {
      mocks.entrevistas = mocks.entrevistas.filter((registro) => registro["id"] !== data.entrevistaId);
      mocks.limpezasPendentes = [{ entrevista_id: data.entrevistaId }];
      return { ok: true, anexoRemovido: false, limpezaConfirmada: false };
    });
    render(<EtapaOuvir />);
    fireEvent.click(within(document.getElementById("entrevista-termo-pendente")!).getByRole("button", { name: "Cancelar rascunho" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));

    const retry = await screen.findByRole("button", { name: "Tentar remover termo novamente" });
    expect(screen.getByRole("status").textContent).toContain("Rascunho cancelado");
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.cancelarRascunho).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Tentar remover termo novamente" })).toBeNull());
  });

  it("rola e destaca o instrumento indicado na navegação para /ouvir", async () => {
    mocks.entrevistas = [entrevista("gestores-1", "gestores_publicos"), entrevista("gestores-2", "gestores_publicos")];
    const scrollIntoView = vi.fn();
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
    try {
      render(<EtapaOuvir focoInstrumento="gestores_publicos" />);
      await waitFor(() => expect(document.getElementById("entrevista-gestores-2")?.getAttribute("data-rascunho-destacado")).toBe("true"));
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    } finally {
      if (originalScrollIntoView) Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: originalScrollIntoView });
      else delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    }
  });

  it("renderiza os quatro cartões diretamente dentro da seção OUVIR em /missoes", () => {
    render(<MissoesTerritorio />);
    const tituloOuvir = screen.getByRole("heading", { name: "Ouvir" });
    expect(tituloOuvir.className).toContain("font-brand-condensed");
    expect(tituloOuvir.className).toContain("text-2xl");
    expect(tituloOuvir.className).toContain("font-bold");
    expect(tituloOuvir.className).toContain("leading-8");
    expect(tituloOuvir.className).toContain("tracking-tight");
    expect(screen.getAllByRole("button", { name: "Iniciar questionário" })).toHaveLength(4);
    expect(screen.queryByText("Abrir instrumentos OUVIR")).toBeNull();
    expect(screen.queryByText("Realizar escuta territorial")).toBeNull();
    expect(screen.queryByText("Identificar oportunidade ou lacuna")).toBeNull();
  });
});
