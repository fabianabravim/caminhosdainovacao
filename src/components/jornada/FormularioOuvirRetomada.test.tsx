import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FormularioGestoresPublicos } from "@/components/jornada/FormularioGestoresPublicos";
import { FormularioSetorProdutivo } from "@/components/jornada/FormularioSetorProdutivo";
import { FormularioInstituicoesPesquisa } from "@/components/jornada/FormularioInstituicoesPesquisa";
import { FormularioInovadores } from "@/components/jornada/FormularioInovadores";
import { blocosInovadores } from "@/data/instrumentoInovadores";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

const mocks = vi.hoisted(() => ({ salvar: vi.fn() }));

vi.mock("@/lib/ouvir.functions", () => ({
  salvarRascunhoOuvir: mocks.salvar,
  enviarEntrevistaOuvir: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload: vi.fn() }) } },
}));
vi.mock("@/components/jornada/MunicipioNucleoSelect", () => ({ MunicipioNucleoSelect: () => null }));
vi.mock("@/components/jornada/ResponsaveisOuvir", () => ({ ResponsaveisOuvir: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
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

describe("retomada dos formulários OUVIR", () => {
  it.each(formularios)("abre %s diretamente na etapa de preenchimento e atualiza a entrevista existente", async (_nome, Formulario) => {
    const entrevista = criarEntrevista();
    mocks.salvar.mockResolvedValue({ entrevista_id: entrevista.id, versao: 2 });
    render(<Formulario nucleoId="serra" userId={entrevista.conector_id} entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);

    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    expect(screen.queryByRole("button", { name: /Iniciar questionário/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledOnce());
    const dadosEnviados = mocks.salvar.mock.calls[0]?.[0].data;
    expect(dadosEnviados.entrevistaId).toBe(entrevista.id);
    expect(dadosEnviados.identificacao.responsavel_1_id).toBe("00000000-0000-4000-8000-000000000001");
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
});
