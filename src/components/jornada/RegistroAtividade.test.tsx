import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render as renderBase, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { RegistroAtividadeProvider, BotaoRegistrarAtividade } from "./RegistroAtividade";
import { MissoesTerritorio } from "./MissoesTerritorio";
import { MinhasAtividades } from "./MinhasAtividades";
import { RelatoriosJornada } from "./RelatoriosJornada";
import { missoesComTipoAtividadeInterno, tipoAtividadeMap, tiposAtividadeParaPerfil } from "@/data/atividades.config";
import { missoesTerritorio } from "@/data/missoes.config";
import { missoesDoMovimento, type MovimentoId } from "@/data/movimentos";
import { missaoSuporteId } from "@/data/mapeamentoSuporte";
import { criarEnvioUnico, errosFormulario, formularioAlterado, vinculoRegistro, type FormularioAtividade } from "./registroAtividadeFormulario";
import { cadastroIniciadoPorMissao, useRegistroAtividade } from "./registroAtividadeBase";
import type { ResultadoRegistro } from "@/context/meuNucleoBase";

const { registrar, navegar, diretorio, perfilMock, atividadesMock } = vi.hoisted(() => ({
  registrar: vi.fn(), navegar: vi.fn(),
  perfilMock: { current: "ADMINISTRADOR" },
  atividadesMock: [] as Array<Record<string, unknown>>,
  diretorio: vi.fn(async (): Promise<{ data: unknown; error?: { code: string } }> => ({ data: {
    responsavel: { id: "responsavel", nome: "Ana Martins", nucleo: "Serra e Fundão" },
    opcoes: [{ id: "colaborador", nome: "Bruno Almeida", nucleo: "Núcleo Caparaó" }],
  } })),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navegar,
  useRouter: () => ({}),
  Link: ({ to, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => React.createElement("a", { ...props, href: to }, children),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: vi.fn(), limparRascunhosComArquivosPendentes: vi.fn(async () => ({ limpezaCompleta: true })) }));
vi.mock("@/lib/ouvir.functions", () => ({
  listarResponsaveisEntrevistaOuvir: vi.fn(async () => []),
  listarMinhasParticipacoesOuvir: vi.fn(async () => []),
  listarEntrevistasOuvir: vi.fn(async () => []),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: diretorio,
} }));
vi.mock("@/components/jornada/EtapaOuvir", () => ({ EtapaOuvir: () => null }));
vi.mock("@/lib/evidenciasFotograficas.browser", () => ({
  carregarEvidencias: vi.fn(async () => []),
  enviarFotos: vi.fn(async (fotos: unknown[]) => fotos.map(() => "foto-validada")),
}));
// Never mount the real data provider: submissions only reach this isolated spy.
vi.mock("@/context/meuNucleoBase", () => ({
  useMeuNucleo: () => ({
    perfil: { userId: "responsavel", perfil: perfilMock.current },
    atividades: atividadesMock,
    atividadesCompartilhadas: [],
    indicadoresIndividuais: [],
    registrarAtividade: registrar,
    missoesPorMovimento: (id: MovimentoId) => missoesDoMovimento(missoesTerritorio, id).map((missao) => ({
      ...missao, status: "nao_iniciada", registrosEmAjuste: 0, registrosEmValidacao: 0,
    })),
  }),
}));

function render(conteudo: React.ReactNode) {
  return renderBase(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{conteudo}</QueryClientProvider>);
}

const vazio: FormularioAtividade = { tipoId: "mapeamento_ativo", data: "", titulo: "", descricao: "", municipio: "", local: "", atores: "", resultados: "", observacoes: "", evidenciaLink: "" };
const valido = { ...vazio, data: "2026-10-22", titulo: "Teste isolado", descricao: "Atividade sem persistência real", observacoes: "Registro de teste sem persistência real" };
const retorno = (extra = {}): ResultadoRegistro => ({ atividade: { ...valido, localizacao: "", id: "isolado", status: "em_validacao", criadoEm: "2026-10-22", missoesRelacionadas: ["exp-mapear-ator", "exp-ambiente"], fonteContribuicao: "ativos_inovacao", ...extra }, missoesRelacionadas: [] });

afterEach(cleanup);
beforeEach(() => {
  registrar.mockReset();
  navegar.mockReset();
  perfilMock.current = "ADMINISTRADOR";
  atividadesMock.splice(0);
  URL.createObjectURL = vi.fn(() => "blob:foto-de-teste");
  URL.revokeObjectURL = vi.fn();
});

async function abrirSelecao() {
  const user = userEvent.setup();
  render(<RegistroAtividadeProvider><BotaoRegistrarAtividade /><a href="#fora">Fora do diálogo</a></RegistroAtividadeProvider>);
  const origem = screen.getByRole("button", { name: "Registrar atividade" });
  await user.click(origem);
  return { user, origem };
}

async function abrir() {
  const fluxo = await abrirSelecao();
  await fluxo.user.click(screen.getByRole("button", { name: "O – Ouvir" }));
  await fluxo.user.click(screen.getByRole("button", { name: "Realizar escuta territorial" }));
  return fluxo;
}

const modalidadesArticular = [
  ["con-articulacao", "articulacao"],
  ["con-conexao-atores", "articulacao"],
  ["con-outro-nucleo", "colaboracao_nucleos"],
  ["tra-mobilizar", "evento_oficina"],
] as const;

function rascunhoArticular(missaoId: string): NonNullable<import("@/components/jornada/registroAtividadeBase").PresetRegistroAtividade["rascunho"]> {
  return {
    id: `rascunho-${missaoId}`, tipoId: "outro", missaoId,
    data: "2026-10-22", municipio: "Cariacica", local: "Centro", titulo: `Rascunho ${missaoId}`,
    descricao: "Descrição específica recuperada", atores: "Atores locais", resultados: "Resultado registrado",
    observacoes: "Observação preservada", localizacao: "", status: "rascunho", criadoEm: "2026-10-22",
    missoesRelacionadas: [missaoId], origemDadosSecundarios: false,
    formaRealizacao: "individual", conectorParticipanteId: null, dadosEspecificos: {}, evidenciasIds: [],
  };
}

function AbrirRascunho({ missaoId }: { missaoId: string }) {
  const { abrir } = useRegistroAtividade();
  return <button type="button" onClick={() => abrir({ rascunho: rascunhoArticular(missaoId) })}>Editar rascunho</button>;
}

function AbrirMissaoDireta({ missaoId }: { missaoId: string }) {
  const { abrirMissao } = useRegistroAtividade();
  return <button type="button" onClick={() => abrirMissao(missaoId)}>Abrir missão</button>;
}

describe("Seleção por movimento e missão", () => {
  it("bloqueia a abertura genérica para Conectores", async () => {
    perfilMock.current = "CONECTOR";
    const user = userEvent.setup();
    render(<RegistroAtividadeProvider><BotaoRegistrarAtividade /></RegistroAtividadeProvider>);

    await user.click(screen.getByRole("button", { name: "Registrar atividade" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("exige origem de missão para iniciar cadastro direto de ambiente ou suporte", () => {
    expect(cadastroIniciadoPorMissao(undefined, "exp-ambiente")).toBe(false);
    expect(cadastroIniciadoPorMissao({ origemRegistroMissao: "exp-suporte" }, "exp-ambiente")).toBe(false);
    expect(cadastroIniciadoPorMissao({ origemRegistroMissao: "exp-ambiente" }, "exp-ambiente")).toBe(true);
  });

  it("restringe o tipo relatório à Coordenação e à Administração", () => {
    expect(tiposAtividadeParaPerfil("CONECTOR").some((tipo) => tipo.id === "relatorio")).toBe(false);
    expect(tiposAtividadeParaPerfil("COORDENACAO").some((tipo) => tipo.id === "relatorio")).toBe(true);
    expect(tiposAtividadeParaPerfil("ADMINISTRADOR").some((tipo) => tipo.id === "relatorio")).toBe(true);
  });

  it("oculta tipos legados em novos cadastros e os mantém disponíveis para retomar registros existentes", () => {
    const tiposLegados = ["mapeamento_ativo", "identificacao_iniciativa", "identificacao_oportunidade"];
    const novos = tiposAtividadeParaPerfil("CONECTOR").map(({ id }) => id);
    expect(novos).not.toEqual(expect.arrayContaining(tiposLegados));
    for (const id of tiposLegados) {
      expect(tiposAtividadeParaPerfil("CONECTOR", id).some((tipo) => tipo.id === id && tipo.legado)).toBe(true);
    }
  });

  it("mantém atividades antigas visíveis e identificadas como legado", () => {
    atividadesMock.push({
      id: "atividade-legada", conectorId: "responsavel", tipoId: "mapeamento_ativo",
      titulo: "Ator cadastrado historicamente", data: "2026-10-22", municipio: "Serra",
      status: "aprovada", criadoEm: "2026-10-22", missoesRelacionadas: [],
    });
    render(<RegistroAtividadeProvider><MinhasAtividades /></RegistroAtividadeProvider>);
    expect(screen.getByRole("heading", { name: "Ator cadastrado historicamente" })).toBeTruthy();
    expect(screen.getByText(/Mapeamento de ator\/ativo/)).toBeTruthy();
    expect(screen.getByText("· Legado")).toBeTruthy();
  });

  it("Coordenação consulta relatórios antigos e pode iniciar um novo", async () => {
    perfilMock.current = "COORDENACAO";
    atividadesMock.push({
      id: "relatorio-legado",
      conectorId: "conector",
      tipoId: "relatorio",
      titulo: "Relatório histórico",
      data: "2026-10-22",
      status: "aprovada",
    });
    const user = userEvent.setup();
    render(<RegistroAtividadeProvider><RelatoriosJornada /></RegistroAtividadeProvider>);

    expect(screen.getByText("Relatório histórico")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Novo Relatório/ }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.getByLabelText("Tipo de atividade (obrigatório)")).toHaveProperty("value", "relatorio");
  });

  it("abre o formulário genérico quando a RPC de participantes ainda não existe", async () => {
    diretorio.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    await abrir();
    expect(await screen.findByText(/Não foi possível consultar os Conectores/)).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByLabelText("Título da atividade (obrigatório)")).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("mantém os quatro movimentos, as missões visíveis e o acesso ao formulário de ambientes", async () => {
    const { user } = await abrirSelecao();
    for (const nome of ["R – Reconhecer", "O – Ouvir", "T – Traduzir", "A – Articular"]) {
      expect(screen.getByRole("button", { name: nome })).toBeDefined();
    }
    await user.click(screen.getByRole("button", { name: "R – Reconhecer" }));
    const suporte = screen.getByRole<HTMLButtonElement>("button", { name: "Mapeamento de suporte" });
    expect(suporte.disabled).toBe(false);
    await user.click(suporte);
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-suporte", search: { cadastro: "novo" }, state: { origemRegistroMissao: missaoSuporteId } });
    expect(screen.queryByLabelText("Tipo de atividade (obrigatório)")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Registrar atividade" }));
    await user.click(screen.getByRole("button", { name: "R – Reconhecer" }));
    expect(screen.queryByRole("button", { name: "Mapear ativos de inovação" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Revelar iniciativa inovadora" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Registrar sem missão" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Mapeamento de ambientes" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-ambiente", search: { cadastro: "novo" }, state: { origemRegistroMissao: "exp-ambiente" } });
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("abre as duas missões de mapeamento independentes dentro do movimento TRADUZIR", async () => {
    const { user } = await abrirSelecao();
    await user.click(screen.getByRole("button", { name: "T – Traduzir" }));
    await user.click(screen.getByRole("button", { name: "Mapeamento de Oportunidades" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-oportunidades", state: { origemRegistroMissao: "des-mapeamento-oportunidades" } });
    await user.click(screen.getByRole("button", { name: "Registrar atividade" }));
    await user.click(screen.getByRole("button", { name: "T – Traduzir" }));
    await user.click(screen.getByRole("button", { name: "Mapeamento de Lacunas" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-lacunas", search: {}, state: { origemRegistroMissao: "des-mapeamento-lacunas" } });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("na tela /missoes do CONECTOR, mostra os dois instrumentos oficiais de TRADUZIR e abre seus formulários", async () => {
    perfilMock.current = "CONECTOR";
    const user = userEvent.setup();
    render(<RegistroAtividadeProvider><MissoesTerritorio /></RegistroAtividadeProvider>);

    const oportunidades = screen.getByRole("heading", { name: "Mapeamento de Oportunidades" }).closest("article");
    const lacunas = screen.getByRole("heading", { name: "Mapeamento de Lacunas" }).closest("article");
    expect(oportunidades).toBeTruthy();
    expect(lacunas).toBeTruthy();
    for (const titulo of ["Atualizar atlas de vocações", "Realizar oficina ou encontro", "Registrar resultado de uma articulação"]) {
      expect(screen.queryByRole("heading", { name: titulo })).toBeNull();
    }

    await user.click(within(oportunidades as HTMLElement).getByRole("button", { name: "Mapear oportunidade" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-oportunidades", state: { origemRegistroMissao: "des-mapeamento-oportunidades" } });
    await user.click(within(lacunas as HTMLElement).getByRole("button", { name: "Mapear lacuna" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-lacunas", search: {}, state: { origemRegistroMissao: "des-mapeamento-lacunas" } });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each(["des-vocacao", "tra-oficina", "tra-resultado"])(
    "não inicia novos registros da missão TRADUZIR substituída %s",
    async (missaoId) => {
      perfilMock.current = "CONECTOR";
      const user = userEvent.setup();
      render(<RegistroAtividadeProvider><AbrirMissaoDireta missaoId={missaoId} /></RegistroAtividadeProvider>);
      await user.click(screen.getByRole("button", { name: "Abrir missão" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(registrar).not.toHaveBeenCalled();
    },
  );

  it("abre o formulário da nova missão sem reutilizar a missão genérica de articulação", async () => {
    const { user } = await abrirSelecao();
    await user.click(screen.getByRole("button", { name: "A – Articular" }));
    await user.click(screen.getByRole("button", { name: "Articulações Realizadas" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/articulacoes-realizadas", search: { cadastro: "novo" }, state: { origemRegistroMissao: "tra-articulacoes-realizadas" } });
    expect(screen.queryByLabelText("Tipo de atividade (obrigatório)")).toBeNull();
  });

  it("volta do formulário às missões e das missões aos movimentos", async () => {
    const { user } = await abrirSelecao();
    await user.click(screen.getByRole("button", { name: "O – Ouvir" }));
    await user.click(screen.getByRole("button", { name: "Realizar escuta territorial" }));
    expect(screen.getByLabelText<HTMLSelectElement>("Tipo de atividade (obrigatório)").value).toBe("escuta_territorial");
    await preencher();
    await user.click(screen.getByRole("button", { name: "Voltar às missões" }));
    await user.click(screen.getByRole("button", { name: /^Descartar$/ }));
    expect(screen.getByRole("button", { name: "Realizar escuta territorial" })).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Voltar aos movimentos" }));
    expect(screen.getByRole("button", { name: "A – Articular" })).toBeDefined();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("fecha pelo botão Cancelar e devolve o foco ao botão de origem", async () => {
    const { user, origem } = await abrirSelecao();
    await user.click(screen.getByRole("button", { name: "R – Reconhecer" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(origem));
  });

  it("reutiliza os mesmos destinos quando o cadastro começa na página Missões", async () => {
    const user = userEvent.setup();
    perfilMock.current = "CONECTOR";
    render(<RegistroAtividadeProvider><MissoesTerritorio /></RegistroAtividadeProvider>);
    const suporte = screen.getByRole<HTMLButtonElement>("button", { name: "Cadastrar suporte" });
    expect(suporte.disabled).toBe(false);
    await user.click(suporte);
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-suporte", search: { cadastro: "novo" }, state: { origemRegistroMissao: missaoSuporteId } });
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Cadastrar ambiente" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/mapeamento-ambiente", search: { cadastro: "novo" }, state: { origemRegistroMissao: "exp-ambiente" } });
    expect(screen.queryByRole("button", { name: "Registrar escuta" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Iniciar questionário" })).toBeNull();
  });
});

async function preencher(foto = true) {
  const forma = screen.getByLabelText<HTMLSelectElement>("Forma de realização (obrigatório)");
  if (!forma.value) fireEvent.change(forma, { target: { value: "individual" } });
  fireEvent.change(screen.getByLabelText("Data (obrigatório)"), { target: { value: valido.data } });
  fireEvent.change(screen.getByLabelText("Título da atividade (obrigatório)"), { target: { value: valido.titulo } });
  fireEvent.change(screen.getByLabelText("O que foi realizado? (obrigatório)"), { target: { value: valido.descricao } });
  fireEvent.change(screen.getByLabelText("Observações Finais (Caderno de Campo) (obrigatório)"), { target: { value: valido.observacoes } });
  if (foto) {
    fireEvent.change(screen.getByLabelText("Selecionar da galeria"), {
      target: { files: [new File(["imagem"], "foto.png", { type: "image/png" })] },
    });
    const fonte = screen.queryByLabelText("Fonte da foto 1");
    if (fonte) fireEvent.change(fonte, { target: { value: "Instituição | Documento de teste" } });
  }
}

describe("tipo genérico derivado para modalidades ARTICULAR", () => {
  it.each(["con-articulacao", "con-conexao-atores", "con-outro-nucleo", "tra-mobilizar"])(
    "não inicia novas atividades da missão ARTICULAR descontinuada %s",
    async (missaoId) => {
      perfilMock.current = "CONECTOR";
      const user = userEvent.setup();
      render(<RegistroAtividadeProvider><AbrirMissaoDireta missaoId={missaoId} /></RegistroAtividadeProvider>);
      await user.click(screen.getByRole("button", { name: "Abrir missão" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(registrar).not.toHaveBeenCalled();
    },
  );

  it("na tela de missões, o CONECTOR vê e abre somente Articulações Realizadas em ARTICULAR", async () => {
    perfilMock.current = "CONECTOR";
    const user = userEvent.setup();
    render(<RegistroAtividadeProvider><MissoesTerritorio /></RegistroAtividadeProvider>);

    const card = screen.getByRole("heading", { name: "Articulações Realizadas" }).closest("article");
    expect(card).toBeTruthy();
    expect(within(card as HTMLElement).getByText("+50 XP")).toBeTruthy();
    for (const titulo of [
      "Registrar nova articulação",
      "Promover conexão entre atores",
      "Colaborar com outro Núcleo Territorial",
      "Mobilizar atores do território",
    ]) expect(screen.queryByRole("heading", { name: titulo })).toBeNull();

    await user.click(within(card as HTMLElement).getByRole("button", { name: "Registrar atividade" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/articulacoes-realizadas", search: { cadastro: "novo" }, state: { origemRegistroMissao: "tra-articulacoes-realizadas" } });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("permite ao CONECTOR iniciar Articulações Realizadas", async () => {
    perfilMock.current = "CONECTOR";
    const user = userEvent.setup();
    render(<RegistroAtividadeProvider><AbrirMissaoDireta missaoId="tra-articulacoes-realizadas" /></RegistroAtividadeProvider>);
    await user.click(screen.getByRole("button", { name: "Abrir missão" }));
    expect(navegar).toHaveBeenCalledWith({ to: "/articulacoes-realizadas", search: { cadastro: "novo" }, state: { origemRegistroMissao: "tra-articulacoes-realizadas" } });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["des-mapeamento-lacunas", "/mapeamento-lacunas", "rascunho"],
    ["des-mapeamento-lacunas", "/mapeamento-lacunas", "ajustes_solicitados"],
    ["tra-articulacoes-realizadas", "/articulacoes-realizadas", "rascunho"],
    ["tra-articulacoes-realizadas", "/articulacoes-realizadas", "ajustes_solicitados"],
  ] as const)("retoma %s (%s, %s) na página própria pelo id do registro", async (missaoId, rota, status) => {
    perfilMock.current = "CONECTOR";
    const user = userEvent.setup();
    function Retomar() {
      const { abrir } = useRegistroAtividade();
      return <button type="button" onClick={() => abrir({ rascunho: { ...rascunhoArticular(missaoId), status } })}>Retomar</button>;
    }
    render(<RegistroAtividadeProvider><Retomar /></RegistroAtividadeProvider>);
    await user.click(screen.getByRole("button", { name: "Retomar" }));
    expect(navegar).toHaveBeenCalledWith({ to: rota, search: { id: `rascunho-${missaoId}` } });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("mantém o rascunho de Oportunidades no diálogo atual", async () => {
    const user = userEvent.setup();
    render(<RegistroAtividadeProvider><AbrirRascunho missaoId="des-mapeamento-oportunidades" /></RegistroAtividadeProvider>);
    await user.click(screen.getByRole("button", { name: "Editar rascunho" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(navegar).not.toHaveBeenCalled();
  });

  it.each(modalidadesArticular)("não exibe nem exige tipo genérico e preserva o rascunho de %s", async (missaoId, tipoId) => {
    const user = userEvent.setup();
    render(<RegistroAtividadeProvider><AbrirRascunho missaoId={missaoId} /></RegistroAtividadeProvider>);
    await user.click(screen.getByRole("button", { name: "Editar rascunho" }));

    expect(screen.queryByLabelText("Tipo de atividade (obrigatório)")).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>("Título da atividade (obrigatório)").value).toBe(`Rascunho ${missaoId}`);
    expect(screen.getByLabelText<HTMLTextAreaElement>("O que foi realizado? (obrigatório)").value).toBe("Descrição específica recuperada");

    await waitFor(() => expect(screen.getByLabelText("Selecionar da galeria")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Selecionar da galeria"), {
      target: { files: [new File(["imagem"], "foto-rascunho.png", { type: "image/png" })] },
    });

    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect(registrar.mock.calls[0]?.[0]).toMatchObject({ tipoId, missaoId, titulo: `Rascunho ${missaoId}` });
    expect(registrar.mock.calls[0]?.[1]).toMatchObject({ rascunho: true, id: `rascunho-${missaoId}` });
  });

  it("não exige o campo genérico na validação quando seu valor vem da missão", () => {
    expect(errosFormulario({ ...valido, tipoId: "" }, { tipoIdDerivadoDaMissao: true })).toEqual({});
  });

  it.each(modalidadesArticular)("não apresenta a classificação genérica no histórico de %s", (missaoId, tipoId) => {
    atividadesMock.push({
      id: `atividade-${missaoId}`, conectorId: "responsavel", tipoId, missaoId,
      titulo: `Atividade ${missaoId}`, data: "2026-10-22", municipio: "Cariacica",
      status: "em_validacao", criadoEm: "2026-10-22", missoesRelacionadas: [missaoId],
    });
    render(<RegistroAtividadeProvider><MinhasAtividades /></RegistroAtividadeProvider>);
    const tipo = tipoAtividadeMap[tipoId]!;
    expect(screen.getByRole("heading", { name: `Atividade ${missaoId}` })).toBeTruthy();
    expect(screen.queryByText(`${tipo.icone} ${tipo.rotulo}`)).toBeNull();
    expect(missoesComTipoAtividadeInterno.has(missaoId)).toBe(true);
  });
});

describe("Etapa 3A sem persistência", () => {
  it("não oferece tipos legados no seletor de um novo registro", async () => {
    await abrir();
    const seletor = screen.getByLabelText<HTMLSelectElement>("Tipo de atividade (obrigatório)");
    const idsDisponiveis = [...seletor.options].map(({ value }) => value);
    expect(idsDisponiveis).not.toEqual(expect.arrayContaining([
      "mapeamento_ativo", "identificacao_iniciativa", "identificacao_oportunidade",
    ]));
  });

  it("gerencia as fotos no formulário genérico sem submeter ou perder os campos", async () => {
    await abrir();
    await preencher(false);
    const foto = (nome: string) => new File(["foto"], nome, { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Tirar foto"), { target: { files: [foto("camera.png")] } });
    const galeria = screen.getByLabelText("Selecionar da galeria");
    fireEvent.change(galeria, { target: { files: [foto("galeria.png")] } });
    fireEvent(galeria, new Event("cancel", { bubbles: true }));
    expect(screen.getAllByRole("img")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("Substituir foto 1"), { target: { files: [foto("nova.png")] } });
    fireEvent.click(screen.getByRole("button", { name: "Remover foto 2" }));
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByLabelText<HTMLInputElement>("Título da atividade (obrigatório)").value).toBe(valido.titulo);
    expect(screen.getByLabelText<HTMLSelectElement>("Forma de realização (obrigatório)").value).toBe("individual");
    expect(registrar).not.toHaveBeenCalled();
  });

  it("rejeita campos obrigatórios vazios e data impossível", () => {
    expect(Object.keys(errosFormulario(vazio)).sort()).toEqual(["data", "descricao", "observacoes", "titulo"]);
    expect(errosFormulario({ ...valido, data: "2026-02-30" }).data).toBeDefined();
    expect(errosFormulario({ ...valido, titulo: "   " }).titulo).toBeDefined();
  });
  it("rejeita links de execução e texto acima do limite", () => {
    expect(errosFormulario({ ...valido, evidenciaLink: "javascript:alert(1)" }).evidenciaLink).toBeDefined();
    expect(errosFormulario({ ...valido, titulo: "a".repeat(501) }).titulo).toBeDefined();
    expect(errosFormulario({ ...valido, evidenciaLink: "https://example.org/evidencia" })).toEqual({});
  });
  it("presets intocados não pedem descarte, textos e nomes de arquivos sim", () => {
    expect(formularioAlterado(vazio, vazio)).toBe(false);
    expect(formularioAlterado(valido, vazio)).toBe(true);
    expect(formularioAlterado(vazio, vazio, "foto.jpg")).toBe(true);
    expect(formularioAlterado(vazio, vazio, undefined, "documento.pdf")).toBe(true);
  });
  it("apresenta apenas o vínculo consumido pelo progresso e o movimento central", () => {
    expect(vinculoRegistro(retorno().atividade)?.missao.id).toBe("exp-mapear-ator");
    expect(vinculoRegistro(retorno().atividade)?.movimento).toBe("Reconhecer");
    expect(vinculoRegistro(retorno({ missaoId: "tra-mobilizar" }).atividade)?.movimento).toBe("Articular");
  });
  it("não inventa vínculo sem contribuição, sem IDs ou com ID desconhecido", () => {
    expect(vinculoRegistro(retorno({ fonteContribuicao: undefined }).atividade)).toBeUndefined();
    expect(vinculoRegistro(retorno({ missoesRelacionadas: [] }).atividade)).toBeUndefined();
    expect(vinculoRegistro(retorno({ missaoId: "inexistente" }).atividade)).toBeUndefined();
  });
  it("bloqueia concorrência e libera o envio após falha", async () => {
    const executar = criarEnvioUnico();
    let resolver: ((value: number) => void) | undefined;
    const enviar = vi.fn(() => new Promise<number>((resolve) => { resolver = resolve; }));
    const primeiro = executar(enviar);
    expect(await executar(enviar)).toBeUndefined();
    expect(enviar).toHaveBeenCalledTimes(1);
    resolver?.(7);
    expect(await primeiro).toBe(7);
    await expect(executar(() => Promise.reject(new Error("Falha")))).rejects.toThrow("Falha");
    expect(await executar(() => Promise.resolve(8))).toBe(8);
  });
  it("leva foco ao campo inicial, contém Tab e retorna à origem ao fechar", async () => {
    const { user, origem } = await abrir();
    expect(document.activeElement).toBe(screen.getByLabelText("Tipo de atividade (obrigatório)"));
    for (let n = 0; n < 18; n++) {
      await user.tab();
      expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    }
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(origem);
    expect(registrar).not.toHaveBeenCalled();
  });
  it("mostra erros junto aos campos e não envia um formulário inválido", async () => {
    const { user } = await abrir();
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    expect(screen.getAllByRole("alert")).toHaveLength(6);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Data (obrigatório)")));
    expect(registrar).not.toHaveBeenCalled();
  });
  it("bloqueia a finalização e o rascunho sem evidências", async () => {
    const { user } = await abrir();
    await preencher(false);
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    expect(screen.getByText(/Inclua pelo menos uma foto/)).toBeDefined();
    expect(registrar).not.toHaveBeenCalled();
    registrar.mockResolvedValue(retorno({ status: "rascunho" }));
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect(registrar.mock.calls[0]?.[1]).toMatchObject({ rascunho: true });
  });
  it("impede que o tipo escolhido atribua a atividade a uma missão incompatível", async () => {
    const { user } = await abrir();
    await preencher();
    await user.selectOptions(screen.getByLabelText("Tipo de atividade (obrigatório)"), "visita_territorial");
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    expect(screen.getByText("Selecione um tipo compatível com esta missão.")).toBeDefined();
    expect(registrar).not.toHaveBeenCalled();
  });
  it("exige o parceiro de outro Núcleo e envia um único registro com as evidências", async () => {
    const { user } = await abrir();
    await preencher();
    expect(await screen.findByText("Ana Martins — Núcleo Serra e Fundão")).toBeDefined();
    await user.selectOptions(screen.getByLabelText("Forma de realização (obrigatório)"), "dupla");
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    expect(screen.getByText("Adicione ao menos um outro Conector à atividade.")).toBeDefined();
    expect(registrar).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Buscar por nome ou Núcleo")).toBeNull();
    await user.selectOptions(screen.getByRole("combobox", { name: "Conectores que participaram com você" }), "colaborador");
    expect(screen.getByRole("button", { name: "Remover Bruno Almeida" })).toBeDefined();
    registrar.mockResolvedValue(retorno());
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(1));
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({
      formaRealizacao: "dupla", conectorParticipanteId: "colaborador", evidenciasIds: ["foto-validada"],
    }), expect.anything());
  });
  it("preserva preenchimento ao cancelar descarte e devolve foco após confirmar", async () => {
    const { user, origem } = await abrir();
    await preencher();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Continuar preenchendo" }));
    expect((screen.getByLabelText("Título da atividade (obrigatório)") as HTMLInputElement).value).toBe(valido.titulo);
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    await user.click(screen.getByRole("button", { name: /^Descartar$/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(origem);
    expect(registrar).not.toHaveBeenCalled();
  });
  it("envia uma vez, impede fechar durante processamento e confirma apenas uma missão", async () => {
    let resolver: ((value: ResultadoRegistro) => void) | undefined;
    registrar.mockImplementation(() => new Promise<ResultadoRegistro>((resolve) => { resolver = resolve; }));
    const { user } = await abrir();
    await preencher();
    const form = screen.getByLabelText("Data (obrigatório)").closest("form");
    if (!form) throw new Error("Formulário ausente");
    fireEvent.submit(form); fireEvent.submit(form);
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(1));
    expect(registrar.mock.calls[0]?.[0].missaoId).toBe("exp-escuta");
    expect((screen.getByRole("button", { name: "ENVIANDO…" }) as HTMLButtonElement).disabled).toBe(true);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeDefined();
    await act(async () => resolver?.(retorno({
      tipoId: "escuta_territorial", missaoId: "exp-escuta",
      missoesRelacionadas: ["exp-escuta"], fonteContribuicao: "escutas_territoriais",
    })));
    expect(screen.getByText("Ouvir")).toBeDefined();
    expect(screen.queryByText(/Esta atividade poderá contribuir/)).toBeNull();
    expect(screen.getByText(/Missão vinculada/).textContent).not.toContain("ambiente");
  });
  it("falha retém preenchimento e permite nova tentativa isolada", async () => {
    registrar.mockRejectedValueOnce(new Error("Falha isolada")).mockResolvedValueOnce(retorno({ fonteContribuicao: undefined }));
    const { user } = await abrir();
    await preencher();
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    expect(await screen.findByRole("alert")).toBeDefined();
    expect((screen.getByLabelText("Título da atividade (obrigatório)") as HTMLInputElement).value).toBe(valido.titulo);
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    expect(await screen.findByText(/Nenhuma missão contabilizada/)).toBeDefined();
    expect(registrar).toHaveBeenCalledTimes(2);
  });
  it("vincula a foto validada e preserva a referência opcional de documento", async () => {
    registrar.mockResolvedValue(retorno({ evidenciasIds: ["foto-validada"], evidenciaDocumento: "documento.pdf" }));
    const { user } = await abrir();
    await preencher();
    await user.click(screen.getByText("Informações adicionais"));
    await user.upload(screen.getByLabelText("Selecionar nome de documento (opcional)"), new File(["texto"], "documento.pdf", { type: "application/pdf" }));
    expect(screen.getByLabelText("Observações Finais (Caderno de Campo) (obrigatório)")).toBeDefined();
    // O campo de localização geográfica foi removido do formulário.
    expect(screen.queryByLabelText("Localização geográfica (opcional)")).toBeNull();
    expect(screen.queryByLabelText("Coordenadas ou ponto de referência")).toBeNull();
    await user.click(screen.getByRole("button", { name: "ENVIAR REGISTRO" }));
    expect(registrar.mock.calls[0]?.[0].evidenciasIds).toEqual(["foto-validada"]);
    expect(registrar.mock.calls[0]?.[0].evidenciaDocumento).toBe("documento.pdf");
    expect(await screen.findByText(/são referências textuais/)).toBeDefined();
  });
});
