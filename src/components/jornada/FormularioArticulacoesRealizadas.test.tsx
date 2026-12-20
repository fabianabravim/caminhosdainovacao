import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormularioArticulacoesRealizadas, RespostasArticulacao } from "./FormularioArticulacoesRealizadas";
import { categoriasArticulacao, titulosArticulacao } from "@/data/articulacoesRealizadas";

const { registrar, upload, conectores } = vi.hoisted(() => ({
  registrar: vi.fn(),
  upload: vi.fn(async (_caminho: string, _arquivo: File, _opcoes: Record<string, unknown>) => ({ error: null })),
  conectores: [
    { id: "conector-1", nome: "Maria Silva", nucleo: "Serra e Fundão", tipo: "perfil" as const },
    { id: "autorizacao-1", nome: "João Santos", nucleo: "Cariacica", tipo: "autorizacao" as const },
    { id: "conector-teste", nome: "Autora", nucleo: "Serra e Fundão", tipo: "perfil" as const },
  ],
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: conectores, isPending: false, isError: false, refetch: vi.fn() }) }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/ouvir.functions", () => ({ listarResponsaveisEntrevistaOuvir: vi.fn(async () => conectores) }));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({ perfil: { userId: "conector-teste" }, registrarAtividade: registrar }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: vi.fn(() => ({ upload, createSignedUrl: vi.fn() })) } } }));
vi.mock("@/lib/evidenciasFotograficas.browser", () => ({
  carregarEvidencias: vi.fn(async () => []),
  enviarFotos: vi.fn(async () => ["evidencia-1"]),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function resultado(id = "atividade-1") {
  return { atividade: { id, status: "rascunho" }, missoesRelacionadas: [] };
}

describe("formulário Articulações Realizadas", () => {
  it("salva um rascunho parcial sem exigir categoria, título, caderno ou evidência", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue(resultado());
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect(registrar.mock.calls[0]?.[0]).toMatchObject({ titulo: "Rascunho", descricao: "" });
    expect(registrar.mock.calls[0]?.[1]).toMatchObject({ rascunho: true });
  });

  it("mostra os campos de Expositor, salva o título no histórico e recupera o título no rascunho", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue(resultado());
    const { unmount } = render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    const categoriaEvento = categoriasArticulacao[3];
    const tituloExpositor = titulosArticulacao[categoriaEvento][3]!;
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriaEvento);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), tituloExpositor);
    expect(screen.queryByLabelText("Descrição do estande")).toBeNull();
    await user.click(screen.getByRole("radio", { name: "Expositor" }));
    expect(screen.getByLabelText("Descrição do estande")).toBeTruthy();
    expect(screen.getByLabelText("Materiais apresentados")).toBeTruthy();
    expect(screen.getByLabelText("Público estimado")).toBeTruthy();
    const seletorPesquisadores = screen.getByRole("combobox", { name: /Conectores que participaram com você/ });
    expect(screen.queryByRole("option", { name: /João Santos/ })).toBeNull();
    expect(screen.queryByRole("option", { name: /Autora/ })).toBeNull();
    await user.selectOptions(seletorPesquisadores, "conector-1");
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    const [dados, opcoes] = registrar.mock.calls[0] as [Record<string, unknown>, Record<string, unknown>];
    expect(dados).toMatchObject({
      missaoId: "tra-articulacoes-realizadas", tipoId: "articulacoes_realizadas",
      titulo: expect.stringContaining(tituloExpositor),
      dadosEspecificos: { categoria: categoriaEvento, titulo_atividade: tituloExpositor, tipo_participacao: "Expositor", pesquisadores: [JSON.stringify(conectores[0])] },
    });
    expect(opcoes).toEqual({ rascunho: true });
    const rascunho = {
      id: "atividade-1", dadosEspecificos: dados["dadosEspecificos"], evidenciasIds: [], data: "2026-12-10",
    } as never;
    unmount();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} rascunho={rascunho} />);
    expect((screen.getByLabelText(/Título da atividade/) as HTMLSelectElement).value).toBe(tituloExpositor);
    expect(screen.getByRole("button", { name: /Remover Maria Silva/ })).toBeTruthy();
  });

  it("requires one photo for submission and keeps the researcher question required", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue({ atividade: { id: "atividade-2", status: "em_validacao" }, missoesRelacionadas: [] });
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[4]);
    expect(screen.queryByLabelText(/Tipo de atividade/i)).toBeNull();
    await user.type(screen.getByLabelText(/Título da atividade/), "Oficina regional");
    await user.selectOptions(screen.getByRole("combobox", { name: /Conectores que participaram com você/ }), "conector-1");
    await user.type(screen.getByLabelText(/Observações Finais|Caderno de Campo/i), "Observações de teste");
    await user.click(screen.getByRole("button", { name: /Enviar para/ }));
    expect(await screen.findByText(/Inclua pelo menos uma foto para salvar ou enviar/)).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();
    const foto = new File(["foto"], "evidencia.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText(/Selecionar da galeria/), foto);
    await user.click(screen.getByRole("button", { name: /Enviar para/ }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
  });

  it("exige participantes e mostra os Conectores com seus Núcleos", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue(resultado());
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[4]);
    await user.type(screen.getByLabelText(/Título da atividade/), "Oficina regional");
    expect(screen.getByRole("combobox", { name: /Conectores que participaram com você/ })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Maria Silva.*Núcleo Serra e Fundão/ })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /João Santos/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect(registrar.mock.calls[0]?.[1]).toMatchObject({ rascunho: true });
  });

  it("mantém participantes legados pré-selecionados e preserva seleções antigas acima do limite novo", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue(resultado("atividade-legada"));
    const legado = Array.from({ length: 5 }, (_, indice) => JSON.stringify({
      id: `legado-${indice}`, nome: `Pesquisador ${indice + 1}`, nucleo: "Núcleo anterior", tipo: "perfil",
    }));
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} rascunho={{
      id: "atividade-legada", data: "2026-12-10", evidenciasIds: [],
      dadosEspecificos: { categoria: categoriasArticulacao[4], titulo_atividade: "Oficina", pesquisadores: legado },
    } as never} />);

    expect(screen.getByText("5 de 4")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Remover Pesquisador 1/ })).toBeTruthy();
    expect((screen.getByRole("combobox", { name: /Conectores que participaram com você/ }) as HTMLSelectElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect((registrar.mock.calls[0]?.[0] as { dadosEspecificos: { pesquisadores: string[] } }).dadosEspecificos.pesquisadores).toEqual(legado);
  });

  it("preserva no rascunho um participante autorizado antigo, sem oferecê-lo como nova opção", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue(resultado("atividade-autorizacao-legada"));
    const participanteLegado = JSON.stringify(conectores[1]);
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} rascunho={{
      id: "atividade-autorizacao-legada", data: "2026-12-10", evidenciasIds: [],
      dadosEspecificos: { categoria: categoriasArticulacao[4], titulo_atividade: "Oficina", pesquisadores: [participanteLegado] },
    } as never} />);

    expect(screen.getByRole("button", { name: /Remover João Santos/ })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /João Santos/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    expect((registrar.mock.calls[0]?.[0] as { dadosEspecificos: { pesquisadores: string[] } }).dadosEspecificos.pesquisadores).toEqual([participanteLegado]);
  });

  it("apresenta no histÃ³rico os participantes salvos com seus NÃºcleos", () => {
    render(<RespostasArticulacao atividade={{
      missaoId: "tra-articulacoes-realizadas",
      dadosEspecificos: { categoria: categoriasArticulacao[4], pesquisadores: [JSON.stringify(conectores[0]), JSON.stringify(conectores[1])] },
      evidenciasIds: [],
    } as never} />);
    expect(screen.getByText(/Maria Silva.*Núcleo Serra e Fundão/)).toBeTruthy();
    expect(screen.getByText(/João Santos.*Núcleo Cariacica/)).toBeTruthy();
  });

  it("atualiza a lista de títulos e limpa a seleção ao trocar de categoria", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[0]);
    const seletor = screen.getByLabelText(/Título da atividade/) as HTMLSelectElement;
    await user.selectOptions(seletor, titulosArticulacao[categoriasArticulacao[0]][0]!);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[1]);
    const seletorAtualizado = screen.getByLabelText(/Título da atividade/) as HTMLSelectElement;
    expect(seletorAtualizado.value).toBe("");
    expect(Array.from(seletorAtualizado.options).map(({ text }) => text)).toContain(titulosArticulacao[categoriasArticulacao[1]][0]!);
    expect(Array.from(seletorAtualizado.options).map(({ text }) => text)).not.toContain(titulosArticulacao[categoriasArticulacao[0]][0]!);
  });

  it.each(categoriasArticulacao)("apresenta somente os títulos predefinidos de %s", async (categoria) => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoria);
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
    registrar.mockResolvedValue(resultado("atividade-pdf"));
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    const categoriaLogistica = categoriasArticulacao[0];
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriaLogistica);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), titulosArticulacao[categoriaLogistica][0]!);
    await user.selectOptions(screen.getByRole("combobox", { name: /Conectores que participaram com você/ }), "conector-1");
    const pdf = new File(["pdf de teste"], "comprovante.pdf", { type: "application/pdf" });
    await user.upload(document.getElementById("art-documentos") as HTMLInputElement, pdf);
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(upload).toHaveBeenCalledOnce());
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(2));
    const caminho = upload.mock.calls[0]?.[0] as string;
    expect(caminho).toContain("conector-teste/atividades/atividade-pdf/");
    const [, dataFinal] = registrar.mock.calls[1] as [Record<string, unknown>, Record<string, unknown>];
    expect(dataFinal).toMatchObject({ rascunho: true, id: "atividade-pdf" });
  });

  it("cria registros separados nas categorias diferentes sem reutilizar o ID anterior", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue(resultado("atividade-nova"));
    const { unmount } = render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    const categoriaReuniao = categoriasArticulacao[1];
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriaReuniao);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), titulosArticulacao[categoriaReuniao][0]!);
    await user.selectOptions(screen.getByRole("combobox", { name: /Conectores que participaram com você/ }), "conector-1");
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    unmount();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[4]);
    await user.type(screen.getByLabelText(/Título da atividade/), "Título de teste");
    await user.selectOptions(screen.getByRole("combobox", { name: /Conectores que participaram com você/ }), "conector-1");
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(2));
    expect(registrar.mock.calls[0]?.[1]).toEqual({ rascunho: true });
    expect(registrar.mock.calls[1]?.[1]).toEqual({ rascunho: true });
  });

  it("solicita um título personalizado para as opções Outro", async () => {
    const user = userEvent.setup();
    render(<FormularioArticulacoesRealizadas origem={null} onClose={vi.fn()} />);
    const categoriaReuniao = categoriasArticulacao[1];
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriaReuniao);
    await user.selectOptions(screen.getByLabelText(/Título da atividade/), titulosArticulacao[categoriaReuniao][4]!);
    expect(screen.getByLabelText(/Especifique o título/)).toBeTruthy();
    expect((screen.getByLabelText(/Especifique o título/) as HTMLInputElement).required).toBe(true);
  });
});
