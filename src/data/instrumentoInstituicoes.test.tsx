import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FormularioInstituicoesPesquisa } from "@/components/jornada/FormularioInstituicoesPesquisa";
import { RelatorioEntrevistaOuvir } from "@/components/jornada/RelatorioEntrevistaOuvir";
import { municipiosES } from "@/lib/municipiosES";
import {
  blocosInstituicoesPesquisa,
  camposIdentificacaoInstituicoes,
  tiposInstituicaoEnsinoPesquisa,
} from "@/data/instrumentoInstituicoes";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

const mocks = vi.hoisted(() => ({ salvar: vi.fn(), enviar: vi.fn(), termo: vi.fn() }));

vi.mock("@/components/jornada/ResponsaveisOuvir", () => ({
  ResponsaveisOuvir: ({ identificacao, aoAlterar }: { identificacao: Record<string, string>; aoAlterar: (campo: string, valor: string) => void }) => createElement(
    "label",
    null,
    "Forma de realização",
    createElement("select", { "aria-label": "Forma de realização", value: identificacao["forma_realizacao"] ?? "", onChange: (event: { target: { value: string } }) => aoAlterar("forma_realizacao", event.target.value) },
      createElement("option", { value: "" }, "Selecione"),
      createElement("option", { value: "individual" }, "Individual"),
      createElement("option", { value: "dupla" }, "Em dupla"),
    ),
  ),
}));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-start")>(),
  useServerFn: () => vi.fn(),
}));
vi.mock("@/lib/ouvir.functions", () => ({
  salvarRascunhoOuvir: mocks.salvar,
  enviarEntrevistaOuvir: mocks.enviar,
  obterUrlTermoConsentimentoOuvir: mocks.termo,
}));

afterEach(cleanup);

const entrevista: EntrevistaOuvir = {
  id: "entrevista-inst3",
  conector_id: "conector-1",
  nucleo_id: "serra",
  instrumento: "instituicoes_pesquisa_inovacao",
  status: "rascunho",
  versao_atual: 1,
  criado_em: "2026-12-09T00:00:00Z",
  atualizado_em: "2026-12-09T00:00:00Z",
  resposta: {
    id: "resposta-inst3",
    entrevista_id: "entrevista-inst3",
    versao: 1,
    versao_instrumento: "1.0",
    identificacao: {
      instituicao_nome: "Instituto de Pesquisa",
      instituicao_tipo: "Ifes",
      municipio: "Serra",
      entrevistado: "Maria Silva",
      data_entrevista: "2026-12-09",
      forma_realizacao: "individual",
    },
    respostas: { ip_q1_percepcao_inovacao: "Resposta recuperada", ip_q10_indicacoes: "Indicação recuperada" },
    caderno_campo: "Nota recuperada do caderno",
    status: "rascunho",
    enviado_em: null,
    criado_em: "2026-12-09T00:00:00Z",
  },
  historicoRespostas: [],
  avaliacoes: [],
};

describe("Instrumento 3 – Instituições de Ensino ou Pesquisa", () => {
  it("mantém os dez itens de identificação, seis blocos e as dez perguntas do roteiro", () => {
    expect(camposIdentificacaoInstituicoes.map(({ id }) => id)).not.toContain("gps");
    expect(tiposInstituicaoEnsinoPesquisa).toEqual(["Ifes", "Ufes", "CEET", "Incaper", "Senar", "hub/incubadora", "NIT", "Outra"]);
    expect(blocosInstituicoesPesquisa.map(({ titulo }) => titulo)).toEqual([
      "Bloco 1 – Percepção sobre inovação",
      "Bloco 2 – Estrutura de pesquisa, extensão e inovação",
      "Bloco 3 – Experiências de inovação",
      "Bloco 4 – Articulação",
      "Bloco 5 – Vocações e lacunas",
      "Bloco 6 – Indicações (obrigatória)",
    ]);
    expect(blocosInstituicoesPesquisa.flatMap(({ perguntas }) => perguntas.map(({ numero }) => numero))).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(blocosInstituicoesPesquisa[0]?.perguntas[0]?.texto).toContain("o que é inovação?");
    expect(blocosInstituicoesPesquisa[1]?.perguntas[0]?.texto).toContain("Núcleo de Inovação Tecnológica");
    expect(blocosInstituicoesPesquisa[2]?.perguntas[0]?.apoio).toBe("Possivelmente vai exigir consulta.");
    expect(blocosInstituicoesPesquisa[0]?.perguntas[0]?.apoio).toContain("Não apresente o conceito do projeto antes da resposta espontânea");
    expect(blocosInstituicoesPesquisa.at(-1)?.perguntas[0]?.apoio).toContain("nome, contato e o motivo da indicação");
  });

  it("inicia o formulário e apresenta municípios, indicações obrigatórias e Caderno de Campo sem GPS", () => {
    render(createElement(FormularioInstituicoesPesquisa, {
      nucleoId: "serra", userId: "conector-1", entrevista: undefined,
      onCancel: () => undefined, onComplete: () => undefined,
    }));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    expect(screen.getByText("Roteiro semiestruturado · Instrumento 3")).toBeTruthy();
    expect(screen.queryByLabelText(/GPS/i)).toBeNull();
    expect(screen.getByText("Respostas complementadas depois?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Bloco 2 – Estrutura de pesquisa/ }));
    expect(screen.getByText(/A instituição possui laboratórios, incubadora/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Bloco 6 – Indicações/ }));
    expect(document.getElementById("ip-ip_q10_indicacoes")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Caderno de Campo/ }));
    expect(screen.getByLabelText("Caderno de Campo")).toBeTruthy();
  });

  it("recupera identificação, respostas e Caderno de Campo de rascunho", () => {
    render(createElement(FormularioInstituicoesPesquisa, {
      nucleoId: "serra", userId: "conector-1", entrevista,
      onCancel: () => undefined, onComplete: () => undefined,
    }));
    expect((screen.getByLabelText(/Instituição \(nome\)/) as HTMLInputElement).value).toBe("Instituto de Pesquisa");
    fireEvent.click(screen.getByRole("button", { name: /Bloco 1 – Percepção sobre inovação/ }));
    expect((document.getElementById("ip-ip_q1_percepcao_inovacao") as HTMLTextAreaElement).value).toBe("Resposta recuperada");
    fireEvent.click(screen.getByRole("button", { name: /Bloco 6 – Indicações/ }));
    expect((document.getElementById("ip-ip_q10_indicacoes") as HTMLTextAreaElement).value).toBe("Indicação recuperada");
    fireEvent.click(screen.getByRole("button", { name: /Caderno de Campo/ }));
    expect((screen.getByLabelText("Caderno de Campo") as HTMLTextAreaElement).value).toBe("Nota recuperada do caderno");
  });

  it("lista todos os municípios da fonte estadual existente e mantém abrangência em campo separado", () => {
    render(createElement(FormularioInstituicoesPesquisa, {
      nucleoId: "serra", userId: "conector-1", entrevista: undefined,
      onCancel: () => undefined, onComplete: () => undefined,
    }));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    const municipio = screen.getByRole("combobox", { name: /Município/ }) as HTMLSelectElement;
    expect([...municipio.options].slice(1).map(({ value }) => value)).toEqual(municipiosES.map(({ nome }) => nome));
    expect([...municipio.options].some(({ value }) => value === "Vitória")).toBe(true);
    expect(document.getElementById("ip-municipios_abrangencia")).toBeTruthy();
  });

  it("encaminha o rascunho com instrumento, Núcleo, resposta e Caderno de Campo", async () => {
    mocks.salvar.mockResolvedValue({ entrevista_id: "entrevista-nova", versao: 1 });
    render(createElement(FormularioInstituicoesPesquisa, {
      nucleoId: "serra", userId: "conector-1", entrevista: undefined,
      onCancel: () => undefined, onComplete: () => undefined,
    }));
    fireEvent.click(screen.getByRole("button", { name: /Iniciar questionário/ }));
    fireEvent.change(screen.getByLabelText("Forma de realização"), { target: { value: "individual" } });
    fireEvent.click(screen.getByRole("button", { name: /Bloco 1 – Percepção sobre inovação/ }));
    fireEvent.change(screen.getByLabelText(/Para o\(a\) senhor\(a\), o que é inovação/), { target: { value: "Inovação registrada" } });
    fireEvent.click(screen.getByRole("button", { name: /Caderno de Campo/ }));
    fireEvent.change(screen.getByLabelText("Caderno de Campo"), { target: { value: "Anotação de teste" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(mocks.salvar).toHaveBeenCalled());
    const chamada = mocks.salvar.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(chamada.data).toMatchObject({
      instrumento: "instituicoes_pesquisa_inovacao",
      nucleoId: "serra",
      respostas: { ip_q1_percepcao_inovacao: "Inovação registrada" },
      cadernoCampo: "Anotação de teste",
      versaoInstrumento: "1.0",
    });
  });

  it("inclui as respostas e identificação no relatório imprimível", () => {
    const html = renderToStaticMarkup(createElement(RelatorioEntrevistaOuvir, { entrevista }));
    expect(html).toContain("Instituto de Pesquisa");
    expect(html).toContain("Tipo de instituição");
    expect(html).toContain("Resposta recuperada");
    expect(html).toContain("Indicação recuperada");
    expect(html).not.toContain("Marcação de GPS");
    expect(html.indexOf("Caderno de Campo")).toBeGreaterThan(html.indexOf("Fechamento:"));
    expect(html).toContain("Nota recuperada do caderno");
  });

  it("prepara validação server-side para as dez perguntas e a identificação do Instrumento 3", () => {
    const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261209000000_instrumento3_instituicoes_pesquisa.sql"), "utf8");
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.salvar_rascunho_entrevista_ouvir");
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.enviar_entrevista_ouvir");
    expect(migration).toContain("'instituicoes_pesquisa_inovacao'");
    for (const { perguntas } of blocosInstituicoesPesquisa) {
      for (const pergunta of perguntas) expect(migration).toContain(`'${pergunta.id}'`);
    }
    const identificacaoInstituicao = migration.slice(migration.indexOf("IF v_instrumento = 'instituicoes_pesquisa_inovacao' AND ("));
    expect(identificacaoInstituicao).not.toContain("'gps'");
    expect(migration).toContain("'consentimento_verbal'");
    expect(migration).toContain("'forma_realizacao'");
    expect(migration).not.toMatch(/\b(DROP|DELETE|TRUNCATE)\b/i);
  });
});
