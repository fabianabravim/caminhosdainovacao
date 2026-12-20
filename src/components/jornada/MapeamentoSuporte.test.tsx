import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MapeamentoSuporte } from "./MapeamentoSuporte";
import { tiposSuporte } from "@/data/mapeamentoSuporte";
import type { FotoFormulario, EvidenciaFotografica } from "@/lib/evidenciasFotograficas";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: vi.fn(), limparRascunhosComArquivosPendentes: vi.fn(async () => ({ limpezaCompleta: true })) }));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({ perfil: { perfil: "CONECTOR", userId: "autor" } }) }));
vi.mock("@/lib/mapeamentoSuporte.browser", () => ({ listarSuportes: async () => [], consultarSuporte: vi.fn() }));
vi.mock("@/lib/evidenciasFotograficas.browser", () => ({
  carregarEvidencias: vi.fn(async () => []),
  enviarFotos: async (fotos: FotoFormulario[], confirmar: (chave: string, foto: EvidenciaFotografica) => void) =>
    fotos.map((foto) => {
      const evidencia = foto.evidencia ?? { id: foto.chave, fonte: foto.fonte, caminho: "foto.jpg" };
      confirmar(foto.chave, evidencia);
      return evidencia.id;
    }),
}));

beforeEach(() => {
  rpc.mockImplementation(async (nome: string) => nome === "diretorio_participantes_atividade" ? { data: {
    responsavel: { id: "autor", nome: "Ana Martins", nucleo: "Serra e Fundão" },
    opcoes: [{ id: "dupla", nome: "João Lima", nucleo: "Colatina" }],
  } } : { data: "cadastro", error: null });
});
afterEach(() => { cleanup(); rpc.mockReset(); vi.unstubAllGlobals(); });

function abrir(iniciarQuestionario = true) {
  const raiz = createRootRoute();
  const router = createRouter({ routeTree: raiz, history: createMemoryHistory({ initialEntries: ["/"] }) });
  render(<RouterContextProvider router={router}><QueryClientProvider client={new QueryClient()}><MapeamentoSuporte iniciarCadastro /></QueryClientProvider></RouterContextProvider>);
  if (iniciarQuestionario) {
    const botaoInicio = screen.queryByRole("button", { name: "Iniciar questionário" });
    if (botaoInicio) fireEvent.click(botaoInicio);
  }
}
function selecionar(nome: string) {
  fireEvent.click(screen.getByRole("radio", { name: nome }));
  fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
}

describe("formulário de Mapeamento de suporte", () => {
  it("apresenta a tela inicial padronizada com o conteúdo e os comandos do suporte", () => {
    abrir(false);
    const titulo = screen.getByRole("heading", { name: "Mapeamento de Suporte" });
    const moldura = titulo.closest("section");
    expect(moldura?.className).toContain("max-w-3xl");
    expect(screen.getByText("Identificação geral, questionário específico e evidências fotográficas.")).toBeTruthy();
    const tituloInstrucoes = screen.getByRole("heading", { name: "Instruções para preenchimento" });
    expect(tituloInstrucoes).toBeTruthy();
    expect(tituloInstrucoes.nextElementSibling?.className).toContain("list-disc space-y-1 pl-5");
    const recompensa = screen.getByText((_, element) => element?.tagName === "P" && element.className.includes("border-t") && element.textContent?.includes("+40 XP") === true); expect(recompensa.textContent).toContain("após validação da Coordenação");
    expect(screen.getByText((_, element) => element?.tagName === "P" && element.textContent?.includes("após validação da Coordenação") === true)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Iniciar questionário" })).toBeTruthy();
  });

  it("exibe a pontuação por cadastro e a condição de validação", () => {
    abrir(false);
    const recompensa = screen.getByText((_, element) => element?.tagName === "P" && element.className.includes("border-t") && element.textContent?.includes("+40 XP") === true); expect(recompensa.textContent).toContain("após validação da Coordenação");
    expect(recompensa).toBeTruthy();
  });

  it.each(tiposSuporte.map((tipo, i) => [tipo.rotulo, [3,7,6,6,4,6,5][i]] as const))(
    "apresenta apenas o questionário de %s", (rotulo, quantidade) => {
      abrir();
      const tipo = screen.getByRole("group", { name: /Tipo de suporte/ });
      expect(within(tipo).getAllByRole<HTMLInputElement>("radio").every((radio) => !radio.checked)).toBe(true);
      selecionar(rotulo);
      expect(screen.getAllByText(/^Pergunta [0-9]+$/)).toHaveLength(quantidade!);
      expect(screen.queryByText("Observações finais")).toBeNull();
    },
  );

  it("mantém ações múltiplas, complemento e identificação durante o descarte confirmado", () => {
    abrir();
    fireEvent.change(screen.getByLabelText(/principal objetivo/), { target: { value: "Objetivo preservado" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Empresas" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Startups" }));
    selecionar("Programa de Inovação");
    fireEvent.click(screen.getByRole("checkbox", { name: "Capacitação e qualificação" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Outras:" }));
    fireEvent.change(screen.getByLabelText("Especifique — Outras:"), { target: { value: "Ação complementar" } });
    fireEvent.click(screen.getByRole("button", { name: /Identificação geral/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Lei" }));
    fireEvent.click(screen.getByRole("button", { name: "Manter tipo atual" }));
    fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
    expect(screen.getByLabelText<HTMLInputElement>("Especifique — Outras:").value).toBe("Ação complementar");
    fireEvent.click(screen.getByRole("button", { name: /Identificação geral/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Lei" }));
    fireEvent.click(screen.getByRole("button", { name: "Alterar tipo e descartar respostas" }));
    expect(screen.getByLabelText<HTMLInputElement>(/principal objetivo/).value).toBe("Objetivo preservado");
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Empresas" }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Startups" }).checked).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Questionário específico/ }));
    expect(screen.queryByText(/Ação complementar/)).toBeNull();
  });

  it("salva a dupla como um rascunho único com evidência", async () => {
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL() { return "blob:suporte-rascunho"; }
      static override revokeObjectURL() {}
    });
    abrir();
    fireEvent.change(screen.getByLabelText(/Forma de realização/), { target: { value: "dupla" } });
    const participante = screen.getByRole("combobox", { name: "Conectores que participaram com você" });
    await within(participante).findByRole("option", { name: "João Lima — Núcleo Colatina" });
    expect(screen.queryByRole("searchbox")).toBeNull();
    fireEvent.change(participante, { target: { value: "dupla" } });
    fireEvent.click(screen.getByRole("button", { name: /Evidências fotográficas/ }));
    fireEvent.change(screen.getByLabelText(/Observações Finais \(Caderno de Campo\)/), { target: { value: "Rascunho de teste" } });
    fireEvent.change(screen.getByLabelText("Selecionar da galeria"), {
      target: { files: [new File(["foto"], "foto.png", { type: "image/png" })] },
    });
    fireEvent.change(screen.getByLabelText("Fonte da foto 1"), { target: { value: "Portal institucional" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    expect(await screen.findByText("Rascunho salvo.")).toBeTruthy();
    expect(rpc.mock.calls.filter(([nome]) => nome === "salvar_mapeamento_suporte")).toEqual([
      ["salvar_mapeamento_suporte", expect.objectContaining({
        p_forma: "dupla", p_participantes: ["dupla"], p_chave_cadastro: expect.any(String), p_chave_operacao: expect.any(String), p_evidencias: [expect.any(String)], p_enviar: false,
      })],
    ]);
  });

  it("mantém a miniatura e sua fonte depois de trocar de etapa", () => {
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL() { return "blob:suporte"; }
      static override revokeObjectURL() {}
    });
    abrir();
    selecionar("Lei");
    fireEvent.click(screen.getByRole("button", { name: /Evidências fotográficas/ }));
    expect(screen.getByLabelText("Tirar foto").getAttribute("capture")).toBe("environment");
    const galeria = screen.getByLabelText("Selecionar da galeria");
    fireEvent.change(galeria, { target: { files: [new File(["foto"], "foto.png", { type: "image/png" })] } });
    fireEvent.change(screen.getByLabelText("Fonte da foto 1"), { target: { value: "Documento institucional" } });
    fireEvent.click(screen.getByRole("button", { name: /Identificação geral/ }));
    fireEvent.click(screen.getByRole("button", { name: /Evidências fotográficas/ }));
    expect(screen.getByRole("img", { name: "Foto 1" }).getAttribute("src")).toBe("blob:suporte");
    expect(screen.getByLabelText<HTMLInputElement>("Fonte da foto 1").value).toBe("Documento institucional");
    expect(rpc.mock.calls.some(([nome]) => nome === "salvar_mapeamento_suporte")).toBe(false);
  });

  it("exige foto com fonte e envia o cadastro por uma única RPC", async () => {
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL() { return "blob:suporte"; }
      static override revokeObjectURL() {}
    });
    abrir();
    fireEvent.change(screen.getByLabelText(/Forma de realização/), { target: { value: "individual" } });
    fireEvent.change(screen.getByLabelText("Município:"), { target: { value: "Vitória" } });
    fireEvent.change(screen.getByLabelText(/Ano de referência da informação/), { target: { value: "2026" } });
    fireEvent.change(screen.getByLabelText(/principal objetivo/), { target: { value: "Apoiar inovação" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Empresas" }));
    selecionar("Lei");
    fireEvent.change(screen.getByLabelText("Número/Ano:"), { target: { value: "100/2026" } });
    fireEvent.click(screen.getByRole("radio", { name: "Específica de inovação" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Incentivos fiscais (tributários)" }));
    fireEvent.click(screen.getByRole("button", { name: /Evidências fotográficas/ }));
    fireEvent.change(screen.getByLabelText(/Observações Finais \(Caderno de Campo\)/), { target: { value: "Registro de teste" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar para avaliação" }));
    expect(screen.getByText(/Inclua pelo menos uma foto/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Selecionar da galeria"), {
      target: { files: [new File(["foto"], "foto.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar para avaliação" }));
    expect(screen.getByText(/Identifique a fonte/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Fonte da foto 1"), { target: { value: "Portal institucional" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar para avaliação" }));
    expect(await screen.findByText("Cadastro enviado para avaliação da Coordenação.")).toBeTruthy();
    expect(rpc.mock.calls.filter(([nome]) => nome === "salvar_mapeamento_suporte")).toEqual([
      ["salvar_mapeamento_suporte", expect.objectContaining({
        p_tipo: "lei", p_municipio: "Vitória", p_ano: 2026, p_versao_esperada: 0,
        p_enviar: true, p_evidencias: [expect.any(String)],
      })],
    ]);
  });
});
