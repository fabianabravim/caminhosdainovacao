import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormularioArticulacoesRealizadas, RespostasArticulacao } from "./FormularioArticulacoesRealizadas";
import { categoriasArticulacao, titulosArticulacao } from "@/data/articulacoesRealizadas";
import { erroParticipantes } from "@/lib/participantesAtividade";
import type { DadosAtividade } from "@/types";

const { registrar, upload, diretorio } = vi.hoisted(() => ({
  registrar: vi.fn(),
  upload: vi.fn(async (_caminho: string, _arquivo: File, _opcoes: Record<string, unknown>) => ({ error: null })),
  diretorio: {
    responsavel: { id: "conector-teste", nome: "Autora", nucleo: "Serra e Fundão" },
    opcoes: [
      { id: "conector-1", nome: "Maria Silva", nucleo: "Serra e Fundão" },
      { id: "conector-2", nome: "Pedro Lima", nucleo: "Cariacica" },
      { id: "conector-teste", nome: "Autora", nucleo: "Serra e Fundão" },
    ],
  },
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: diretorio, isPending: false, isError: false, refetch: vi.fn() }) }));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({ perfil: { userId: "conector-teste" }, registrarAtividade: registrar }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: vi.fn(() => ({ upload, createSignedUrl: vi.fn() })) } } }));
vi.mock("@/lib/evidenciasFotograficas.browser", () => ({
  carregarEvidencias: vi.fn(async () => []),
  enviarFotos: vi.fn(async () => ["evidencia-1"]),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function resultado(id = "atividade-1", status = "rascunho") {
  return { atividade: { id, status }, missoesRelacionadas: [] };
}

/** O contexto real aplica erroParticipantes (sem simulação) antes de gravar; o mock repete essa regra. */
function registrarComValidacaoReal(id = "atividade-1") {
  registrar.mockImplementation(async (dados: DadosAtividade, opcoes?: { rascunho?: boolean }) => {
    const ids = [...(dados.conectorParticipanteId ? [dados.conectorParticipanteId] : []), ...(dados.participantesAdicionaisIds ?? [])];
    const problema = erroParticipantes({ forma: dados.formaRealizacao ?? "", participantesIds: ids }, "conector-teste");
    if (problema) throw new Error(problema);
    return resultado(id, opcoes?.rascunho ? "rascunho" : "em_validacao");
  });
}

type Usuario = ReturnType<typeof userEvent.setup>;
const pesquisador = (id: string, nome: string, nucleo: string, tipo = "perfil") => JSON.stringify({ id, nome, nucleo, tipo });
const navEtapas = () => screen.getByRole("navigation", { name: "Etapas do questionário" });
const etapa = (nome: string) => within(navEtapas()).getByRole("button", { name: new RegExp(`${nome}$`) });
const seletorConectores = () => screen.getByRole("combobox", { name: /Conectores que participaram com você/ });
async function irPara(user: Usuario, nome: string) { await user.click(etapa(nome)); }
async function iniciar(user: Usuario) { await user.click(screen.getByRole("button", { name: /Iniciar questionário/ })); }
async function escolherCategoria(user: Usuario, categoria: string) {
  await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoria);
  await irPara(user, "Campos da categoria");
}
async function escolherForma(user: Usuario, forma: "individual" | "dupla") {
  await irPara(user, "Participantes");
  await user.selectOptions(screen.getByLabelText(/Forma de realização/), forma);
}
const salvarRascunho = (user: Usuario) => user.click(screen.getByRole("button", { name: "Salvar rascunho" }));

describe("Articulações Realizadas: introdução, etapas e rodapé", () => {
  it("abre pelo cartão de introdução com título, descrição, Voltar e Iniciar questionário, sem instruções", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={onClose} apresentarComoPagina />);
    expect(screen.getByRole("heading", { name: "Articulações Realizadas" })).toBeTruthy();
    expect(screen.getByText("Registre uma atividade realizada pelo projeto, selecione sua categoria e preencha os campos correspondentes.")).toBeTruthy();
    expect(screen.queryByText("Instruções para preenchimento")).toBeNull();
    expect(screen.getByText("+50 XP")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByLabelText("Categoria da atividade")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("mostra as 5 etapas na ordem e o rodapé Cancelar, Salvar rascunho, Voltar/Avançar e Enviar para revisão", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    expect(within(navEtapas()).getAllByRole("button").map(({ textContent }) => textContent)).toEqual([
      "1Categoria da atividade", "2Campos da categoria", "3Participantes", "4Caderno de Campo", "5Documentos e evidências",
    ]);
    expect(screen.getByText("Questionário · 1 de 5")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Salvar rascunho" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[1]);
    await user.click(screen.getByRole("button", { name: /Avançar/ }));
    expect(screen.getByText("Questionário · 2 de 5")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Voltar/ })).toBeTruthy();
    await irPara(user, "Documentos e evidências");
    expect(screen.queryByRole("button", { name: /Avançar/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Enviar para revisão" })).toBeTruthy();
    expect(screen.getByLabelText(/Anexar documentos em PDF/)).toBeTruthy();
    await irPara(user, "Caderno de Campo");
    expect(screen.getByLabelText(/Caderno de Campo/)).toBeTruthy();
  });

  it("só avança da etapa 1 depois de escolher a categoria", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    expect((screen.getByRole("button", { name: /Avançar/ }) as HTMLButtonElement).disabled).toBe(true);
    for (const nome of ["Campos da categoria", "Participantes", "Caderno de Campo", "Documentos e evidências"]) {
      expect((etapa(nome) as HTMLButtonElement).disabled).toBe(true);
    }
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[0]);
    expect((screen.getByRole("button", { name: /Avançar/ }) as HTMLButtonElement).disabled).toBe(false);
    await user.click(screen.getByRole("button", { name: /Avançar/ }));
    expect(screen.getByLabelText(/Título da atividade/)).toBeTruthy();
  });

  it("Cancelar com alterações pede confirmação antes de sair", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={onClose} apresentarComoPagina />);
    await iniciar(user);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[0]);
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByText("Descartar preenchimento?")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Descartar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("formulário Articulações Realizadas", () => {
  it("usa o bloco compartilhado de participantes com Individual e Com outros Conectores", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await escolherCategoria(user, categoriasArticulacao[4]);
    await irPara(user, "Participantes");
    const forma = screen.getByLabelText(/Forma de realização/) as HTMLSelectElement;
    expect(Array.from(forma.options).map(({ text }) => text)).toEqual(["Selecione", "Individual", "Com outros Conectores"]);
    expect(screen.getByText("Participantes da atividade")).toBeTruthy();
  });

  it("salva um rascunho parcial Individual sem exigir título, caderno ou evidência e mostra a confirmação", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    registrarComValidacaoReal();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={onClose} apresentarComoPagina />);
    await iniciar(user);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[4]);
    await escolherForma(user, "individual");
    await salvarRascunho(user);

    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect(registrar.mock.calls[0]?.[0]).toMatchObject({
      titulo: `${categoriasArticulacao[4]}: ${categoriasArticulacao[4]}`, formaRealizacao: "individual", conectorParticipanteId: null, participantesAdicionaisIds: [],
    });
    expect(registrar.mock.calls[0]?.[1]).toMatchObject({ rascunho: true });
    expect(await screen.findByRole("heading", { name: "Rascunho salvo" })).toBeTruthy();
    expect(screen.getByText("O registro pode ser acompanhado em Minhas atividades.")).toBeTruthy();
    expect(screen.getByText("Situação: Rascunho.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Concluir" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("não envia o rascunho sem forma de realização e leva à etapa Participantes", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[4]);
    await salvarRascunho(user);
    expect(await screen.findByText("Selecione a forma de realização.")).toBeTruthy();
    expect(screen.getByText("Questionário · 3 de 5")).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("exige ao menos um Conector em Com outros Conectores e mostra os Núcleos, sem o autor", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await escolherCategoria(user, categoriasArticulacao[4]);
    await user.type(screen.getByLabelText(/Título da atividade/), "Oficina regional");
    await escolherForma(user, "dupla");
    expect(screen.getByRole("option", { name: /Maria Silva.*Núcleo Serra e Fundão/ })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /Autora/ })).toBeNull();
    await salvarRascunho(user);
    expect(await screen.findByText("Adicione ao menos um outro Conector à atividade.")).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("grava o mesmo payload de antes (colunas oficiais e pesquisadores em JSON) e recupera tudo no rascunho", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal();
    const { unmount } = render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    const categoriaEvento = categoriasArticulacao[3];
    const tituloExpositor = titulosArticulacao[categoriaEvento][3]!;
    await iniciar(user);
    await escolherCategoria(user, categoriaEvento);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), tituloExpositor);
    expect(screen.queryByLabelText("Descrição do estande")).toBeNull();
    await user.click(screen.getByRole("radio", { name: "Expositor" }));
    expect(screen.getByLabelText("Descrição do estande")).toBeTruthy();
    expect(screen.getByLabelText("Materiais apresentados")).toBeTruthy();
    expect(screen.getByLabelText("Público estimado")).toBeTruthy();
    await escolherForma(user, "dupla");
    await user.selectOptions(seletorConectores(), "conector-1");
    await user.selectOptions(seletorConectores(), "conector-2");
    await salvarRascunho(user);
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    const [dados, opcoes] = registrar.mock.calls[0] as [DadosAtividade, Record<string, unknown>];
    const pesquisadores = [pesquisador("conector-1", "Maria Silva", "Serra e Fundão"), pesquisador("conector-2", "Pedro Lima", "Cariacica")];
    expect(dados).toEqual({
      tipoId: "articulacoes_realizadas", missaoId: "tra-articulacoes-realizadas",
      dadosEspecificos: { categoria: categoriaEvento, titulo_atividade: tituloExpositor, titulo_personalizado: "", tipo_participacao: "Expositor", cadernoCampo: "", pesquisadores },
      data: expect.any(String), municipio: "", local: "",
      titulo: `${categoriaEvento}: ${tituloExpositor}`, descricao: `Registro de ${categoriaEvento}`,
      atores: "Maria Silva — Núcleo Serra e Fundão; Pedro Lima — Núcleo Cariacica",
      resultados: "", observacoes: "", localizacao: "", evidenciasIds: ["evidencia-1"],
      formaRealizacao: "dupla", conectorParticipanteId: "conector-1", participantesAdicionaisIds: ["conector-2"],
    });
    expect(opcoes).toEqual({ rascunho: true });
    unmount();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina rascunho={{
      id: "atividade-1", status: "rascunho", dadosEspecificos: dados.dadosEspecificos, evidenciasIds: [], data: "2026-12-10",
      formaRealizacao: "dupla", conectorParticipanteId: "conector-1", participantesAdicionaisIds: ["conector-2"],
      participantesIdentificacao: { participantes: [
        { id: "conector-teste", nome: "Autora", nucleo: "Serra e Fundão" },
        { id: "conector-1", nome: "Maria Silva", nucleo: "Serra e Fundão" },
        { id: "conector-2", nome: "Pedro Lima", nucleo: "Cariacica" },
      ] },
    } as never} />);
    expect(screen.queryByRole("button", { name: /Iniciar questionário/ })).toBeNull();
    expect((screen.getByLabelText("Categoria da atividade") as HTMLSelectElement).value).toBe(categoriaEvento);
    await irPara(user, "Campos da categoria");
    expect((screen.getByLabelText(/Título da atividade/) as HTMLSelectElement).value).toBe(tituloExpositor);
    await irPara(user, "Participantes");
    expect((screen.getByLabelText(/Forma de realização/) as HTMLSelectElement).value).toBe("dupla");
    expect(screen.getByRole("button", { name: /Remover Maria Silva/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Remover Pedro Lima/ })).toBeTruthy();
  });

  it("retoma registro em ajustes com os dados preenchidos e reenvia para revisão", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal("atividade-ajustes");
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina rascunho={{
      id: "atividade-ajustes", status: "ajustes_solicitados", data: "2026-12-10", evidenciasIds: [],
      formaRealizacao: "individual", conectorParticipanteId: null, participantesAdicionaisIds: [],
      dadosEspecificos: { categoria: categoriasArticulacao[4], titulo_atividade: "Oficina", cadernoCampo: "Caderno preservado", pesquisadores: [] },
    } as never} />);
    expect(screen.getByText("Questionário · 1 de 5")).toBeTruthy();
    await irPara(user, "Campos da categoria");
    expect((screen.getByLabelText(/Título da atividade/) as HTMLInputElement).value).toBe("Oficina");
    await irPara(user, "Participantes");
    expect((screen.getByLabelText(/Forma de realização/) as HTMLSelectElement).value).toBe("individual");
    expect(screen.queryByRole("combobox", { name: /Conectores que participaram com você/ })).toBeNull();
    await irPara(user, "Caderno de Campo");
    expect((screen.getByLabelText(/Caderno de Campo/) as HTMLTextAreaElement).value).toBe("Caderno preservado");
    await irPara(user, "Documentos e evidências");
    await user.upload(screen.getByLabelText(/Selecionar da galeria/), new File(["foto"], "evidencia.jpg", { type: "image/jpeg" }));
    await user.click(screen.getByRole("button", { name: "Enviar para revisão" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect(registrar.mock.calls[0]?.[1]).toEqual({ rascunho: false, id: "atividade-ajustes" });
    expect(await screen.findByRole("heading", { name: "Atividade enviada" })).toBeTruthy();
    expect(screen.getByText("Situação: Em validação.")).toBeTruthy();
  });

  it("requires one photo for submission and allows an Individual record", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue(resultado("atividade-2", "em_validacao"));
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await escolherCategoria(user, categoriasArticulacao[4]);
    expect(screen.queryByLabelText(/Tipo de atividade/i)).toBeNull();
    await user.type(screen.getByLabelText(/Título da atividade/), "Oficina regional");
    await escolherForma(user, "individual");
    await irPara(user, "Caderno de Campo");
    await user.type(screen.getByLabelText(/Observações Finais|Caderno de Campo/i), "Observações de teste");
    await irPara(user, "Documentos e evidências");
    await user.click(screen.getByRole("button", { name: /Enviar para/ }));
    expect(await screen.findByText(/Inclua pelo menos uma foto para salvar ou enviar/)).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();
    const foto = new File(["foto"], "evidencia.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText(/Selecionar da galeria/), foto);
    await user.click(screen.getByRole("button", { name: /Enviar para/ }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect(registrar.mock.calls[0]?.[0]).toMatchObject({ formaRealizacao: "individual", conectorParticipanteId: null, participantesAdicionaisIds: [], observacoes: "Observações de teste" });
    expect(registrar.mock.calls[0]?.[1]).toMatchObject({ rascunho: false });
  });

  it("no envio, leva à etapa do campo pendente (título e Caderno de Campo)", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[4]);
    await escolherForma(user, "individual");
    await irPara(user, "Documentos e evidências");
    await user.click(screen.getByRole("button", { name: "Enviar para revisão" }));
    expect(await screen.findByText("Informe o título da atividade.")).toBeTruthy();
    expect(screen.getByText("Questionário · 2 de 5")).toBeTruthy();
    await user.type(screen.getByLabelText(/Título da atividade/), "Oficina regional");
    await irPara(user, "Documentos e evidências");
    await user.click(screen.getByRole("button", { name: "Enviar para revisão" }));
    expect(await screen.findByText(/Preencha Observações Finais/)).toBeTruthy();
    expect(screen.getByText("Questionário · 4 de 5")).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();
  });

  it("pré-seleciona pesquisadores antigos como Com outros Conectores, sem o autor, e exige respeitar o limite de 4", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal("atividade-legada");
    const legado = Array.from({ length: 5 }, (_, indice) => pesquisador(`legado-${indice}`, `Pesquisador ${indice + 1}`, "Núcleo anterior"));
    const autor = pesquisador("conector-teste", "Autora", "Serra e Fundão");
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina rascunho={{
      id: "atividade-legada", status: "rascunho", data: "2026-12-10", evidenciasIds: [], formaRealizacao: null,
      dadosEspecificos: { categoria: categoriasArticulacao[4], titulo_atividade: "Oficina", pesquisadores: [autor, ...legado] },
    } as never} />);

    await irPara(user, "Participantes");
    expect((screen.getByLabelText(/Forma de realização/) as HTMLSelectElement).value).toBe("dupla");
    expect(screen.getByText("5 de 4")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Remover Autora/ })).toBeNull();
    expect((seletorConectores() as HTMLSelectElement).disabled).toBe(true);
    await salvarRascunho(user);
    expect(await screen.findByText(/no máximo 5 Conectores participantes/)).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Remover Pesquisador 5/ }));
    await salvarRascunho(user);
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    const dados = registrar.mock.calls[0]?.[0] as DadosAtividade;
    expect(dados).toMatchObject({ formaRealizacao: "dupla", conectorParticipanteId: "legado-0", participantesAdicionaisIds: ["legado-1", "legado-2", "legado-3"] });
    expect(dados.dadosEspecificos?.["pesquisadores"]).toEqual(legado.slice(0, 4));
  });

  it("preserva no registro um pesquisador antigo sem perfil, sem transformá-lo em participante", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal("atividade-autorizacao-legada");
    const autorizacao = pesquisador("autorizacao-1", "João Santos", "Cariacica", "autorizacao");
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina rascunho={{
      id: "atividade-autorizacao-legada", status: "rascunho", data: "2026-12-10", evidenciasIds: [], formaRealizacao: null,
      dadosEspecificos: { categoria: categoriasArticulacao[4], titulo_atividade: "Oficina", pesquisadores: [autorizacao, "Nome livre antigo"] },
    } as never} />);

    await irPara(user, "Participantes");
    expect((screen.getByLabelText(/Forma de realização/) as HTMLSelectElement).value).toBe("");
    await user.selectOptions(screen.getByLabelText(/Forma de realização/), "individual");
    await salvarRascunho(user);
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    const dados = registrar.mock.calls[0]?.[0] as DadosAtividade;
    expect(dados).toMatchObject({ formaRealizacao: "individual", conectorParticipanteId: null, participantesAdicionaisIds: [] });
    expect(dados.dadosEspecificos?.["pesquisadores"]).toEqual([autorizacao, "Nome livre antigo"]);
  });

  it("apresenta no histórico os participantes salvos com seus Núcleos", () => {
    render(<RespostasArticulacao atividade={{
      missaoId: "tra-articulacoes-realizadas",
      dadosEspecificos: { categoria: categoriasArticulacao[4], pesquisadores: [pesquisador("conector-1", "Maria Silva", "Serra e Fundão"), pesquisador("autorizacao-1", "João Santos", "Cariacica", "autorizacao")] },
      evidenciasIds: [],
    } as never} />);
    expect(screen.getByText(/Maria Silva.*Núcleo Serra e Fundão/)).toBeTruthy();
    expect(screen.getByText(/João Santos.*Núcleo Cariacica/)).toBeTruthy();
  });

  it("atualiza a lista de títulos e limpa a seleção ao trocar de categoria", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await escolherCategoria(user, categoriasArticulacao[0]);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), titulosArticulacao[categoriasArticulacao[0]][0]!);
    await irPara(user, "Categoria da atividade");
    await escolherCategoria(user, categoriasArticulacao[1]);
    const seletorAtualizado = screen.getByLabelText(/Título da atividade/) as HTMLSelectElement;
    expect(seletorAtualizado.value).toBe("");
    expect(Array.from(seletorAtualizado.options).map(({ text }) => text)).toContain(titulosArticulacao[categoriasArticulacao[1]][0]!);
    expect(Array.from(seletorAtualizado.options).map(({ text }) => text)).not.toContain(titulosArticulacao[categoriasArticulacao[0]][0]!);
  });

  it.each(categoriasArticulacao)("apresenta somente os títulos predefinidos de %s", async (categoria) => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await escolherCategoria(user, categoria);
    if (categoria === categoriasArticulacao[4]) {
      expect(screen.getByLabelText(/Título da atividade/).tagName).toBe("INPUT");
      expect((screen.getByLabelText(/Título da atividade/) as HTMLInputElement).required).toBe(true);
      return;
    }
    const opcoes = Array.from((screen.getByLabelText(/Título da atividade/) as HTMLSelectElement).options).map(({ text }) => text);
    expect(opcoes.slice(1)).toEqual(titulosArticulacao[categoria]);
  });

  it("salva anexos PDF no bucket privado pelo caminho vinculado ao registro", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal("atividade-pdf");
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    const categoriaLogistica = categoriasArticulacao[0];
    await iniciar(user);
    await escolherCategoria(user, categoriaLogistica);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), titulosArticulacao[categoriaLogistica][0]!);
    await escolherForma(user, "dupla");
    await user.selectOptions(seletorConectores(), "conector-1");
    await irPara(user, "Documentos e evidências");
    const pdf = new File(["pdf de teste"], "comprovante.pdf", { type: "application/pdf" });
    await user.upload(document.getElementById("art-documentos") as HTMLInputElement, pdf);
    await salvarRascunho(user);
    await waitFor(() => expect(upload).toHaveBeenCalledOnce());
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(2));
    const caminho = upload.mock.calls[0]?.[0] as string;
    expect(caminho).toContain("conector-teste/atividades/atividade-pdf/");
    for (const [dados] of registrar.mock.calls as [DadosAtividade][]) {
      expect(dados).toMatchObject({ formaRealizacao: "dupla", conectorParticipanteId: "conector-1" });
    }
    const [, dataFinal] = registrar.mock.calls[1] as [Record<string, unknown>, Record<string, unknown>];
    expect(dataFinal).toMatchObject({ rascunho: true, id: "atividade-pdf" });
  });

  it("cria registros separados nas categorias diferentes sem reutilizar o ID anterior", async () => {
    const user = userEvent.setup();
    registrarComValidacaoReal("atividade-nova");
    const { unmount } = render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    const categoriaReuniao = categoriasArticulacao[1];
    await iniciar(user);
    await escolherCategoria(user, categoriaReuniao);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), titulosArticulacao[categoriaReuniao][0]!);
    await escolherForma(user, "individual");
    await salvarRascunho(user);
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    unmount();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    await iniciar(user);
    await escolherCategoria(user, categoriasArticulacao[4]);
    await user.type(screen.getByLabelText(/Título da atividade/), "Título de teste");
    await escolherForma(user, "dupla");
    await user.selectOptions(seletorConectores(), "conector-1");
    await salvarRascunho(user);
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(2));
    expect(registrar.mock.calls[0]?.[1]).toEqual({ rascunho: true });
    expect(registrar.mock.calls[1]?.[1]).toEqual({ rascunho: true });
  });

  it("solicita um título personalizado para as opções Outro", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} apresentarComoPagina />);
    const categoriaReuniao = categoriasArticulacao[1];
    await iniciar(user);
    await escolherCategoria(user, categoriaReuniao);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), titulosArticulacao[categoriaReuniao][4]!);
    expect(screen.getByLabelText(/Especifique o título/)).toBeTruthy();
    expect((screen.getByLabelText(/Especifique o título/) as HTMLInputElement).required).toBe(true);
  });

  it("mantém o modo diálogo disponível com o mesmo fluxo em etapas", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    expect(screen.getByRole("dialog")).toBeTruthy();
    await iniciar(user);
    expect(screen.getByLabelText("Categoria da atividade")).toBeTruthy();
  });
});
