import { cleanup, fireEvent, render as renderBase, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { orientacaoObservacoes, perguntasPorTipo, tiposAmbiente } from "@/data/mapeamentoAmbiente";
import { MapeamentoAmbiente } from "./MapeamentoAmbiente";
import type { EvidenciaFotografica, FotoFormulario } from "@/lib/evidenciasFotograficas";
import type { Tables } from "@/integrations/supabase/types";

const { listar, salvar, upload, acesso, globalScope, diretorio, obter, rpc } = vi.hoisted(() => ({
  listar: vi.fn(async (): Promise<any> => ({ mapeamentos: [] as Tables<"mapeamentos_ambientes">[], globalProjection: false })),
  salvar: vi.fn(async (_entrada: unknown) => ({ id: "rascunho" })),
  upload: vi.fn(),
  acesso: vi.fn(async () => ({ global: false, nucleos: [] as { id: string; nome: string }[] })),
  globalScope: { enabled: false },
  diretorio: vi.fn(async () => [
    { id: "responsavel", nome: "Ana Martins", nucleo: "Serra e Fundão", tipo: "perfil" as const },
    { id: "dupla", nome: "Jo\u00e3o Lima", nucleo: "Colatina", tipo: "perfil" as const },
  ]),
  obter: vi.fn(),
  rpc: vi.fn(async () => ({ data: { responsavel: { id: "responsavel", nome: "Ana Martins", nucleo: "Serra e Fundão" }, opcoes: [{ id: "dupla", nome: "João Lima", nucleo: "Colatina" }] }, error: null })),
}));
vi.mock("@/lib/evidenciasFotograficas.browser", () => ({
  carregarEvidencias: async () => [],
  enviarFotos: async (fotos: FotoFormulario[], aoEnviar: (chave: string, evidencia: EvidenciaFotografica) => void) =>
    fotos.map((foto) => {
      if (foto.evidencia) return foto.evidencia.id;
      upload(foto.chave);
      aoEnviar(foto.chave, { id: foto.chave, caminho: "foto.jpg", fonte: foto.fonte });
      return foto.chave;
    }),
}));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({
  perfil: { perfil: "CONECTOR", userId: "responsavel", nucleoId: globalScope.enabled ? null : "serra" },
  abrangenciaGlobalTeste: globalScope.enabled,
  missaoPorId: () => ({ progressoAtual: 0, metaTotal: 0, pontuacao: 50, status: "nao_iniciada" }),
}) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc,
} }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: vi.fn(), limparRascunhosComArquivosPendentes: vi.fn(async () => ({ limpezaCompleta: true })) }));
vi.mock("@/lib/ouvir.functions", () => ({ listarResponsaveisEntrevistaOuvir: diretorio }));
vi.mock("@/lib/mapeamentoAmbiente.functions", () => ({
  consultarAcessoMapeamento: acesso,
  listarMeusMapeamentos: listar,
  salvarMapeamentoAmbiente: salvar,
  obterMeuMapeamento: obter,
}));

afterEach(() => {
  cleanup();
  salvar.mockReset();
  salvar.mockResolvedValue({ id: "rascunho" });
  listar.mockReset();
  listar.mockResolvedValue({ mapeamentos: [], globalProjection: false });
  upload.mockClear();
  acesso.mockReset();
  acesso.mockResolvedValue({ global: false, nucleos: [] });
  diretorio.mockReset();
  diretorio.mockResolvedValue([
    { id: "responsavel", nome: "Ana Martins", nucleo: "Serra e Fundão", tipo: "perfil" },
    { id: "dupla", nome: "João Lima", nucleo: "Colatina", tipo: "perfil" },
  ]);
  obter.mockReset();
  globalScope.enabled = false;
});

function render(conteudo: React.ReactNode, iniciarQuestionario = true) {
  const raiz = createRootRoute();
  const router = createRouter({ routeTree: raiz, history: createMemoryHistory({ initialEntries: ["/"] }) });
  const resultado = renderBase(<RouterContextProvider router={router}><QueryClientProvider client={new QueryClient()}>{conteudo}</QueryClientProvider></RouterContextProvider>);
  const botaoInicio = iniciarQuestionario && screen.queryByRole("button", { name: /Iniciar question/ });
  if (botaoInicio) fireEvent.click(botaoInicio);
  return resultado;
}

function anexarFoto(fonte = "Portal institucional") {
  vi.stubGlobal("URL", class extends URL {
    static override createObjectURL() { return "blob:ambiente-teste"; }
    static override revokeObjectURL() {}
  });
  fireEvent.change(screen.getByLabelText("Selecionar da galeria"), {
    target: { files: [new File(["foto"], "foto.png", { type: "image/png" })] },
  });
  fireEvent.change(screen.getByLabelText("Fonte da foto 1"), { target: { value: fonte } });
}

describe("questionários da missão Mapeamento de ambientes", () => {
  it("apresenta o início padronizado antes das perguntas", () => {
    render(<MapeamentoAmbiente iniciarCadastro />, false);
    expect(screen.getByText("Instruções para preenchimento")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Iniciar questionário" })).toBeTruthy();
    expect(screen.queryByLabelText("Nome do ambiente de inovação")).toBeNull();
  });

  it("identifica a etapa como Caderno de Campo e preserva a orientação e o campo existente", () => {
    render(<MapeamentoAmbiente iniciarCadastro />);
    fireEvent.click(screen.getByRole("button", { name: /Observações Finais \(Caderno de Campo\)/ }));
    expect(screen.getByRole("heading", { level: 3, name: /Observações Finais \(Caderno de Campo\)/ })).toBeTruthy();
    expect(screen.getByText(orientacaoObservacoes)).toBeTruthy();
    expect(screen.getByLabelText(orientacaoObservacoes).tagName).toBe("TEXTAREA");
  });

  it("abre o cadastro direto sem consultar tabelas do histórico", async () => {
    listar.mockResolvedValueOnce({ mapeamentos: [], globalProjection: false });
    render(<MapeamentoAmbiente iniciarCadastro />);
    expect(screen.getByLabelText("Nome do ambiente de inovação")).toBeTruthy();
    expect(screen.queryByLabelText("Núcleo Territorial do cadastro")).toBeNull();
    expect(listar).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Meus envios" })).toBeNull();
  });

  it("mostra falha objetiva e permite repetir a consulta de Meus envios", async () => {
    listar
      .mockRejectedValueOnce(new Error("Não foi possível carregar seus envios. Tente novamente."))
      .mockResolvedValueOnce({ mapeamentos: [], globalProjection: false });
    render(<MapeamentoAmbiente />);

    const alerta = await screen.findByRole("alert");
    expect(within(alerta).getByText("Não foi possível carregar seus envios. Tente novamente.")).toBeTruthy();
    expect(screen.queryByText(/consulta de ambientes mapeados.*não está disponível neste ambiente/i)).toBeNull();

    fireEvent.click(within(alerta).getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Você ainda não cadastrou ambientes.")).toBeTruthy();
    expect(listar).toHaveBeenCalledTimes(2);
  });

  it("permite que a conta de teste inicie o cadastro sem consultar nem selecionar nucleos", async () => {
    globalScope.enabled = true;
    acesso.mockResolvedValueOnce({ global: true, nucleos: [] });
    render(<MapeamentoAmbiente iniciarCadastro />);
    expect(screen.queryByLabelText(/Contexto territorial/)).toBeNull();
    expect(acesso).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Forma de realização (obrigatório)"), { target: { value: "individual" } });
    fireEvent.change(screen.getByLabelText("Nome do ambiente de inovação"), { target: { value: "Ambiente de teste" } });
    fireEvent.click(screen.getByRole("radio", { name: "Incubadora" }));
    fireEvent.click(screen.getByRole("button", { name: /Observações Finais \(Caderno de Campo\)/ }));
    fireEvent.change(screen.getByLabelText(orientacaoObservacoes), { target: { value: "Observação de teste" } });
    anexarFoto();
    fireEvent.click(screen.getByRole("button", { name: /Salvar rascunho/ }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith({ data: expect.objectContaining({ nucleoId: null }) }));
  });

  it("salva um rascunho parcial sem caderno de campo nem evidência", async () => {
    render(<MapeamentoAmbiente iniciarCadastro />);
    fireEvent.change(screen.getByLabelText("Forma de realização (obrigatório)"), { target: { value: "individual" } });
    fireEvent.click(screen.getByRole("button", { name: /Observações Finais \(Caderno de Campo\)/ }));
    fireEvent.click(screen.getByRole("button", { name: /Salvar rascunho/ }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith({ data: expect.objectContaining({
      nome: null, municipio: null, tipo: null, enviar: false, evidenciasIds: [],
    }) }));
  });
  it("reutiliza o diretório autorizado e salva o ID real do Conector participante", async () => {
    render(<MapeamentoAmbiente iniciarCadastro />);
    fireEvent.change(screen.getByLabelText("Forma de realização (obrigatório)"), { target: { value: "dupla" } });

    const participante = await screen.findByRole<HTMLSelectElement>("combobox", { name: "Conectores que participaram com você" });
    expect(await within(participante).findByRole("option", { name: "Jo\u00e3o Lima — N\u00facleo Colatina" })).toBeTruthy();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(rpc).toHaveBeenCalledWith("diretorio_participantes_atividade");
    fireEvent.change(participante, { target: { value: "dupla" } });
    fireEvent.change(screen.getByLabelText("Nome do ambiente de inovação"), { target: { value: "Ambiente teste" } });
    fireEvent.click(screen.getByRole("button", { name: /Observações Finais \(Caderno de Campo\)/ }));
    fireEvent.change(screen.getByLabelText(orientacaoObservacoes), { target: { value: "Observação de teste" } });
    anexarFoto();
    fireEvent.click(screen.getByRole("button", { name: /Salvar rascunho/ }));

    await waitFor(() => expect(salvar).toHaveBeenCalledWith({
      data: expect.objectContaining({
        formaRealizacao: "dupla",
        participantesIds: ["dupla"],
        enviar: false,
      }),
    }));
  });

  it("recupera o participante selecionado ao continuar um rascunho", async () => {
    listar.mockResolvedValueOnce({
      globalProjection: false,
      mapeamentos: [{
        id: "rascunho-1", nome: "Ambiente salvo", municipio: "Serra", tipo: "incubadora",
        status: "rascunho", proprio: true, conector_id: "responsavel", evidencias_ids: [],
      } as any],
    });
    obter.mockResolvedValueOnce({
      mapeamento: {
        id: "rascunho-1", conector_id: "responsavel", forma_realizacao: "dupla",
        conector_participante_id: "dupla", evidencias_ids: [],
      },
      respostas: { identificacao: {}, especificas: {}, observacoes: "" },
      revisoes: [],
    });

    render(<MapeamentoAmbiente />);
    const continuar = await screen.findByRole<HTMLButtonElement>("button", { name: "Continuar rascunho" });
    await waitFor(() => expect(continuar.disabled).toBe(false));
    fireEvent.click(continuar);
    fireEvent.click(await screen.findByRole("button", { name: /Iniciar question/ }));
    const participante = await screen.findByRole<HTMLSelectElement>("combobox", { name: "Conectores que participaram com você" });
    expect(within(participante).queryByRole("option", { name: /Jo.*Colatina/ })).toBeNull();
    expect(await screen.findByRole("button", { name: "Remover João Lima" })).toBeTruthy();
  });

  it("não mostra ambientes de terceiros em Meus envios para a conta global", async () => {
    globalScope.enabled = true;
    listar.mockResolvedValueOnce({
      globalProjection: true,
      mapeamentos: [{
        id: "ambiente-terceiro",
        nucleo_id: "colatina",
        nucleo_nome: "Colatina",
        nome: "Ambiente compartilhável",
        municipio: "Colatina",
        tipo: "incubadora",
        status: null,
        proprio: false,
        versao_atual: null,
        possivel_duplicado: true,
        updated_at: null,
        submitted_at: null,
        approved_at: null,
        evidencias_ids: [],
        conector_id: null,
        conector_participante_id: null,
        forma_realizacao: null,
        participantes_identificacao: null,
        possivel_duplicado_de: null,
        globalProjection: true,
      }],
    });
    render(<MapeamentoAmbiente />);

    expect(await screen.findByText("Você ainda não cadastrou ambientes.")).toBeTruthy();
    expect(screen.queryByText("Ambiente compartilhável")).toBeNull();
    expect(screen.queryByText("Núcleo: Colatina")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver detalhes" })).toBeNull();
    expect(screen.queryByText(/possível cadastro duplicado/)).toBeNull();
    expect(screen.queryByText("Situação indisponível")).toBeNull();
    expect(screen.queryByText("Atividade compartilhada")).toBeNull();
  });

  it("preserva status e acompanhamento para o próprio envio no escopo global", async () => {
    globalScope.enabled = true;
    listar.mockResolvedValueOnce({
      globalProjection: true,
      mapeamentos: [{
        id: "ambiente-proprio",
        nucleo_id: "serra",
        nucleo_nome: "Serra e Fundão",
        nome: "Meu ambiente",
        municipio: "Serra",
        tipo: "incubadora",
        status: "em_validacao",
        proprio: true,
        versao_atual: 1,
        possivel_duplicado: false,
        updated_at: "2026-12-08T12:00:00.000Z",
        submitted_at: "2026-12-08T12:00:00.000Z",
        approved_at: null,
        evidencias_ids: [],
        conector_id: "responsavel",
        conector_participante_id: null,
        forma_realizacao: null,
        participantes_identificacao: null,
        possivel_duplicado_de: null,
        globalProjection: true,
      }],
    });
    render(<MapeamentoAmbiente />);

    expect(await screen.findByText("Meu ambiente")).toBeTruthy();
    expect(screen.getByText("Aguardando Coordenação")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ver detalhes" })).toBeTruthy();
  });

  it("repete a mesma operação após falha na gravação e reaproveita a foto confirmada", async () => {
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL() { return "blob:foto"; }
      static override revokeObjectURL() {}
    });
    try {
      salvar.mockRejectedValueOnce(new Error("Não foi possível salvar o mapeamento."));
      render(<MapeamentoAmbiente iniciarCadastro />);
      fireEvent.change(screen.getByLabelText("Forma de realização (obrigatório)"), { target: { value: "individual" } });
      fireEvent.change(screen.getByLabelText("Nome do ambiente de inovação"), { target: { value: "Ambiente de teste" } });
      fireEvent.click(screen.getByRole("button", { name: /Observações Finais/ }));
      fireEvent.change(screen.getByLabelText(orientacaoObservacoes), { target: { value: "Observação de teste" } });
      fireEvent.change(screen.getByLabelText("Selecionar da galeria"), {
        target: { files: [new File(["foto"], "evidencia.png", { type: "image/png" })] },
      });
      fireEvent.change(screen.getByLabelText("Fonte da foto 1"), { target: { value: "Documento IJSN" } });
      const rascunho = screen.getByRole("button", { name: /Salvar rascunho/ });
      fireEvent.click(rascunho);
      await screen.findByText("Não foi possível salvar o mapeamento.");
      expect(screen.getByRole("img", { name: "Foto 1" })).toBeTruthy();
      expect((screen.getByLabelText("Fonte da foto 1") as HTMLInputElement).value).toBe("Documento IJSN");
      fireEvent.click(rascunho);
      await screen.findByText("Rascunho salvo.");
      expect(salvar).toHaveBeenCalledTimes(2);
      expect(salvar.mock.calls[1]?.[0]).toEqual(salvar.mock.calls[0]?.[0]);
      expect(upload).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("preserva etapas, respostas e dupla ao incluir, cancelar, substituir e remover fotos", async () => {
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL(arquivo: Blob) { return `blob:${(arquivo as File).name}`; }
      static override revokeObjectURL() {}
    });
    try {
      render(<MapeamentoAmbiente iniciarCadastro />);
      fireEvent.change(screen.getByLabelText("Nome do ambiente de inovação"), { target: { value: "Ambiente teste" } });
      fireEvent.change(screen.getByLabelText("Forma de realização (obrigatório)"), { target: { value: "dupla" } });
      const dupla = screen.getByRole("combobox", { name: "Conectores que participaram com você" });
      await within(dupla).findByRole("option", { name: "Jo\u00e3o Lima — N\u00facleo Colatina" });
      fireEvent.change(dupla, { target: { value: "dupla" } });
      fireEvent.click(screen.getByRole("radio", { name: "Incubadora" }));
      fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
      fireEvent.click(screen.getByRole("radio", { name: "Fundação" }));
      const finais = screen.getByRole("button", { name: /Observações Finais/ });
      fireEvent.click(finais);
      const observacoes = screen.getByRole("textbox");
      fireEvent.change(observacoes, { target: { value: "Observações preenchidas" } });
      const camera = screen.getByLabelText("Tirar foto");
      const galeria = screen.getByLabelText("Selecionar da galeria");
      expect(camera.getAttribute("capture")).toBe("environment");
      expect(galeria.getAttribute("multiple")).not.toBeNull();
      const selecionar = (campo: HTMLElement, nome: string) =>
        fireEvent.change(campo, { target: { files: [new File(["foto"], nome, { type: "image/png" })] } });
      selecionar(camera, "camera.png");
      selecionar(galeria, "galeria.png");
      fireEvent(galeria, new Event("cancel", { bubbles: true }));
      fireEvent.change(galeria, { target: { files: [] } });
      expect(screen.getAllByRole("img")).toHaveLength(2);
      selecionar(screen.getByLabelText("Substituir foto 1"), "substituta.png");
      expect(screen.getByRole("img", { name: "Foto 1" }).getAttribute("src")).toBe("blob:substituta.png");
      fireEvent.click(screen.getByRole("button", { name: "Remover foto 2" }));
      expect(finais.getAttribute("aria-current")).toBe("step");
      expect((observacoes as HTMLTextAreaElement).value).toBe("Observações preenchidas");
      expect(salvar).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: /Identificação geral/ }));
      expect(screen.getByLabelText<HTMLInputElement>("Nome do ambiente de inovação").value).toBe("Ambiente teste");
      expect(screen.getByLabelText<HTMLSelectElement>("Forma de realização (obrigatório)").value).toBe("dupla");
      expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Conectores que participaram com você" }).value).toBe("");
      expect(screen.getByRole("button", { name: "Remover João Lima" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
      expect(screen.getByRole<HTMLInputElement>("radio", { name: "Fundação" }).checked).toBe(true);
      fireEvent.click(finais);
      expect(screen.getAllByRole("img")).toHaveLength(1);
      expect(screen.getByLabelText<HTMLTextAreaElement>(orientacaoObservacoes).value).toBe("Observações preenchidas");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("anexa fotos em navegadores sem crypto.randomUUID", () => {
    const randomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
    vi.stubGlobal("crypto", { getRandomValues: randomValues });
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL() { return "blob:foto-sem-random-uuid"; }
      static override revokeObjectURL() {}
    });
    try {
      render(<MapeamentoAmbiente iniciarCadastro />);
      fireEvent.click(screen.getByRole("button", { name: /Observações Finais/ }));
      fireEvent.change(screen.getByLabelText("Selecionar da galeria"), {
        target: { files: [new File(["foto"], "evidencia.jpg", { type: "image/jpeg" })] },
      });
      expect(screen.getByRole("img", { name: "Foto 1" })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(tiposAmbiente)("exibe somente as perguntas de $label", ({ value, label }) => {
    render(<MapeamentoAmbiente iniciarCadastro />);
    const etapa = screen.getByRole<HTMLButtonElement>("button", { name: /Questionário específico/ });
    expect(etapa.disabled).toBe(true);
    const categorias = screen.getByRole("group", { name: /Tipo de ambiente de inovação/ });
    fireEvent.click(within(categorias).getByRole("radio", { name: label }));
    if (value === "outro") expect(screen.getByLabelText("Especifique o tipo de ambiente")).toBeTruthy();
    fireEvent.click(etapa);
    expect(screen.getAllByText(/^Pergunta \d+$/)).toHaveLength(perguntasPorTipo[value].length);
    for (const [tipo, perguntas] of Object.entries(perguntasPorTipo)) {
      for (const pergunta of perguntas) {
        const enunciado = screen.queryByText(pergunta.enunciado, { exact: false });
        if (tipo === value) expect(enunciado).toBeTruthy();
        else expect(enunciado).toBeNull();
      }
    }
  });

  it("preserva o rascunho e confirma o descarte antes de trocar de categoria", async () => {
    render(<MapeamentoAmbiente iniciarCadastro />);
    fireEvent.change(screen.getByLabelText("Forma de realização (obrigatório)"), { target: { value: "individual" } });
    fireEvent.change(screen.getByLabelText("Nome do ambiente de inovação"), { target: { value: "Ambiente teste" } });
    fireEvent.click(screen.getByRole("radio", { name: "Incubadora" }));
    fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Fundação" }));
    fireEvent.click(screen.getByRole("button", { name: /Observações Finais \(Caderno de Campo\)/ }));
    fireEvent.change(screen.getByLabelText(orientacaoObservacoes), { target: { value: "Rascunho de teste" } });
    anexarFoto();
    fireEvent.click(screen.getByRole("button", { name: /Salvar rascunho/ }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith({
      data: expect.objectContaining({
        enviar: false,
        evidenciasIds: [expect.any(String)],
        formaRealizacao: "individual",
        participantesIds: [],
        tipo: "incubadora",
        respostas: expect.objectContaining({ especificas: expect.objectContaining({ naturezaJuridica: "naturezaJuridica_1" }) }),
      }),
    }));
    fireEvent.click(screen.getByRole("button", { name: /Identificação geral/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Aceleradora" }));
    fireEvent.click(screen.getByRole("button", { name: "Manter tipo atual" }));
    fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Fundação" }).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Identificação geral/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Aceleradora" }));
    fireEvent.click(screen.getByRole("button", { name: "Alterar tipo e descartar respostas" }));
    expect(screen.getByLabelText<HTMLInputElement>("Nome do ambiente de inovação").value).toBe("Ambiente teste");
    fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
    expect(screen.queryByRole("radio", { name: "Fundação" })).toBeNull();
  });

  it("permite múltiplas instituições no Parque Tecnológico e condiciona a especificação", () => {
    render(<MapeamentoAmbiente iniciarCadastro />);
    fireEvent.click(screen.getByRole("radio", { name: "Parque Tecnológico" }));
    fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
    const instituicoes = within(screen.getByRole("group", { name: /Quais tipos de instituições/ }));
    const tecnologia = instituicoes.getByRole("checkbox", { name: "Empresas de base tecnológica" });
    const startups = instituicoes.getByRole("checkbox", { name: "Startups" });
    const outros = instituicoes.getByRole("checkbox", { name: "Outros:" });
    fireEvent.click(tecnologia);
    fireEvent.click(startups);
    expect(tecnologia.getAttribute("aria-checked")).toBe("true");
    expect(startups.getAttribute("aria-checked")).toBe("true");
    expect(instituicoes.queryByRole("textbox")).toBeNull();
    fireEvent.click(outros);
    expect(instituicoes.getByRole("textbox", { name: /Especifique/ })).toBeTruthy();
    fireEvent.click(outros);
    expect(instituicoes.queryByRole("textbox")).toBeNull();
  });

  it("remove o cartão de resumo e mantém a pontuação do cadastro aprovado", async () => {
    listar.mockResolvedValueOnce({
      mapeamentos: [{
        id: "ambiente-1", nome: "Ambiente teste", municipio: "Serra", tipo: "incubadora",
        status: "aprovado", versao_atual: 1, possivel_duplicado: false, possivel_duplicado_de: null,
        created_at: "2026-12-04T12:00:00.000Z", updated_at: "2026-12-04T12:00:00.000Z",
        submitted_at: "2026-12-04T12:00:00.000Z",
        approved_at: "2026-12-04T12:00:00.000Z", evidencias_ids: [], conector_id: "responsavel",
        conector_participante_id: null, forma_realizacao: "individual", participantes_identificacao: {},
        nucleo_id: "serra",
      } as unknown as Tables<"mapeamentos_ambientes">],
    });
    render(<MapeamentoAmbiente />);
    expect(await screen.findByText("Ambiente teste")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Meus ambientes mapeados" })).toBeNull();
    expect(screen.queryByText("+50 XP")).toBeNull();
    expect(screen.queryByRole("link", { name: "Escolher missão para cadastrar" })).toBeNull();
    expect(screen.getByText(/Aprovado · \+50 XP/)).toBeTruthy();
  });
});
