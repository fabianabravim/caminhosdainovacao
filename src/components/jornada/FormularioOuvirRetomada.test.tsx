import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FormularioGestoresPublicos } from "@/components/jornada/FormularioGestoresPublicos";
import { FormularioSetorProdutivo } from "@/components/jornada/FormularioSetorProdutivo";
import { FormularioInstituicoesPesquisa } from "@/components/jornada/FormularioInstituicoesPesquisa";
import { FormularioInovadores } from "@/components/jornada/FormularioInovadores";
import { blocosInovadores } from "@/data/instrumentoInovadores";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

const mocks = vi.hoisted(() => ({ salvar: vi.fn(), enviar: vi.fn(), salvarVinculos: vi.fn() }));

vi.mock("@/lib/ouvir.functions", () => ({
  salvarRascunhoOuvir: mocks.salvar,
  enviarEntrevistaOuvir: mocks.enviar,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload: vi.fn() }) } },
}));
vi.mock("@/components/jornada/MunicipioNucleoSelect", () => ({ MunicipioNucleoSelect: () => null }));
vi.mock("@/components/jornada/ResponsaveisOuvir", () => ({ ResponsaveisOuvir: () => null }));
vi.mock("@/hooks/use-evidencias-entrevista-ouvir", () => ({
  useEvidenciasEntrevistaOuvir: () => ({
    evidencias: [], carregando: false, erro: false, recarregar: vi.fn(), salvarVinculos: mocks.salvarVinculos,
    fotos: { fotos: [], progresso: null, erro: undefined, alterar: vi.fn(), enviar: vi.fn().mockResolvedValue([]) },
  }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function criarEntrevista(): EntrevistaOuvir {
  const id = "00000000-0000-4000-8000-000000000123";
  return {
    id,
    conector_id: "00000000-0000-4000-8000-000000000001",
    nucleo_id: "serra",
    instrumento: "inovadores",
    status: "rascunho",
    versao_atual: 1,
    criado_em: "2026-12-14T12:00:00Z",
    atualizado_em: "2026-12-14T12:00:00Z",
    resposta: {
      id: "00000000-0000-4000-8000-000000000124",
      entrevista_id: id,
      versao: 1,
      versao_instrumento: "1.0",
      identificacao: { entrevistado: "Pessoa entrevistada", forma_realizacao: "individual", municipio: "Vitória", responsavel_1_id: "00000000-0000-4000-8000-000000000001", responsavel_1_nome: "Conector Responsável" },
      respostas: { [blocosInovadores[0]!.perguntas[0]!.id]: "Resposta que já estava salva" },
      caderno_campo: "Impressão registrada no caderno",
      status: "rascunho",
      enviado_em: null,
      criado_em: "2026-12-14T12:00:00Z",
    },
    historicoRespostas: [],
    avaliacoes: [],
  };
}

const formularios = [
  ["Gestores Públicos", FormularioGestoresPublicos],
  ["Setor Produtivo", FormularioSetorProdutivo],
  ["Instituições de Pesquisa", FormularioInstituicoesPesquisa],
  ["Inovadores", FormularioInovadores],
] as const;

describe("introduções dos formulários OUVIR", () => {
  it.each(formularios)("não mostra instruções e exibe o XP do módulo %s", (_nome, Formulario) => {
    const { container } = render(<Formulario nucleoId="serra" userId="00000000-0000-4000-8000-000000000001" entrevista={undefined} onCancel={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.queryByRole("heading", { name: /Instruções para preenchimento/ })).toBeNull();
    expect(container.querySelector("p.border-t")?.textContent).toContain("+100 XP");
    expect(screen.getByRole("button", { name: /Iniciar questionário/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeTruthy();
  });

  it.each(formularios)("exibe evidências opcionais com aviso no módulo %s", (_nome, Formulario) => {
    const entrevista = criarEntrevista();
    render(<Formulario nucleoId="serra" userId={entrevista.conector_id} entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Caderno de Campo/ }));
    expect(screen.getByText("Evidências fotográficas (opcionais)")).toBeTruthy();
    expect(screen.getByText("Se desejar, anexe fotos de apoio à entrevista. Você pode incluir até dez. Capturas de sites institucionais e imagens documentais são aceitas. Informe a instituição e o link ou a referência do documento, se houver.")).toBeTruthy();
    expect(screen.getByText("Não fotografe o entrevistado sem a autorização dele.")).toBeTruthy();
    expect(screen.queryByLabelText(/Fonte da foto/)).toBeNull();
  });
});

describe("retomada dos formulários OUVIR", () => {
  it.each(formularios)("abre %s diretamente na etapa de preenchimento e atualiza a entrevista existente", async (_nome, Formulario) => {
    const entrevista = criarEntrevista();
    mocks.salvar.mockResolvedValue({ entrevista_id: entrevista.id, versao: 2 });
    render(<Formulario nucleoId="serra" userId={entrevista.conector_id} entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);

    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    expect(screen.queryByRole("button", { name: /Iniciar questionário/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledOnce());
    await waitFor(() => expect(mocks.salvarVinculos).toHaveBeenCalledWith(entrevista.id));
    const dadosEnviados = mocks.salvar.mock.calls[0]?.[0].data;
    expect(dadosEnviados.entrevistaId).toBe(entrevista.id);
    expect(dadosEnviados.identificacao.forma_realizacao).toBe("individual");
    expect(dadosEnviados.identificacao.responsavel_1_id).toBeUndefined();
    expect(dadosEnviados.identificacao.participantes_ids).toBeUndefined();
    expect(dadosEnviados.respostas[blocosInovadores[0]!.perguntas[0]!.id]).toBe("Resposta que já estava salva");
    expect(dadosEnviados.cadernoCampo).toBe("Impressão registrada no caderno");
  });

  it("recupera respostas e caderno de campo já salvos no formulário de Inovadores", () => {
    const entrevista = criarEntrevista();
    const pergunta = blocosInovadores[0]!.perguntas[0]!;
    render(<FormularioInovadores nucleoId="serra" userId={entrevista.conector_id} entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: new RegExp(blocosInovadores[0]!.titulo) }));
    expect((document.getElementById(`in-${pergunta.id}`) as HTMLTextAreaElement).value).toBe("Resposta que já estava salva");

    fireEvent.click(screen.getByRole("button", { name: /Caderno de Campo/ }));
    expect((screen.getByLabelText("Caderno de Campo") as HTMLTextAreaElement).value).toBe("Impressão registrada no caderno");
  });

  it("não envia a entrevista se o vínculo das evidências falhar", async () => {
    const entrevista = criarEntrevista();
    entrevista.instrumento = "gestores_publicos";
    entrevista.resposta.identificacao = {
      forma_realizacao: "individual", termo_consentimento_path: "autor/entrevista/termo-consentimento.pdf",
      consentimento_verbal: "sim", complementacao_posterior: "nao",
    } as unknown as Record<string, string>;
    mocks.salvar.mockResolvedValue({ entrevista_id: entrevista.id, versao: 2 });
    mocks.salvarVinculos.mockRejectedValue(new Error("Falha ao vincular evidências"));
    const { container } = render(<FormularioGestoresPublicos nucleoId="serra" userId={entrevista.conector_id} entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);

    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Falha ao vincular evidências"));
    expect(mocks.enviar).not.toHaveBeenCalled();
  });

  it("envia a entrevista sem fotos e vincula antes da RPC de envio", async () => {
    const entrevista = criarEntrevista();
    entrevista.instrumento = "gestores_publicos";
    entrevista.resposta.identificacao = {
      forma_realizacao: "individual", termo_consentimento_path: "autor/entrevista/termo-consentimento.pdf",
      consentimento_verbal: "sim", complementacao_posterior: "nao",
    } as unknown as Record<string, string>;
    const ordem: string[] = [];
    mocks.salvar.mockImplementation(async () => { ordem.push("rascunho"); return { entrevista_id: entrevista.id, versao: 2 }; });
    mocks.salvarVinculos.mockImplementation(async () => { ordem.push("vinculo"); });
    mocks.enviar.mockImplementation(async () => { ordem.push("envio"); });
    const { container } = render(<FormularioGestoresPublicos nucleoId="serra" userId={entrevista.conector_id} entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);

    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() => expect(ordem).toEqual(["rascunho", "vinculo", "envio"]));
  });

  it("retoma participantes do snapshot novo e envia somente os UUIDs dos outros Conectores", async () => {
    const entrevista = criarEntrevista();
    entrevista.resposta.identificacao = {
      forma_realizacao: "dupla",
      participantes: [
        { id: entrevista.conector_id, nome: "Autora", nucleo: "Serra e Fundão" },
        { id: "00000000-0000-4000-8000-000000000002", nome: "Participante", nucleo: "Vitória" },
      ],
    } as unknown as Record<string, string>;
    mocks.salvar.mockResolvedValue({ entrevista_id: entrevista.id, versao: 2 });
    render(<FormularioInovadores nucleoId="serra" userId={entrevista.conector_id} entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledOnce());
    const identificacaoEnviada = mocks.salvar.mock.calls[0]?.[0].data.identificacao;
    expect(identificacaoEnviada.forma_realizacao).toBe("dupla");
    expect(identificacaoEnviada.participantes_ids).toEqual(["00000000-0000-4000-8000-000000000002"]);
    expect(identificacaoEnviada.participantes).toBeUndefined();
    expect(identificacaoEnviada.responsavel_1_id).toBeUndefined();
    expect(identificacaoEnviada.responsavel_2_id).toBeUndefined();
  });
});
