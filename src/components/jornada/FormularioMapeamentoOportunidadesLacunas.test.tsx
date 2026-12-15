import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormularioMapeamentoOportunidadesLacunas } from "./FormularioMapeamentoOportunidadesLacunas";
import { missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId } from "@/data/mapeamentoOportunidadesLacunas";
import type { AtividadeRegistrada } from "@/types";

const { registrar } = vi.hoisted(() => ({ registrar: vi.fn() }));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({ perfil: { userId: "conector-1" }, registrarAtividade: registrar }) }));
vi.mock("@/components/jornada/ParticipantesAtividade", async () => {
  const React = await import("react");
  return {
    ParticipantesAtividade: ({ aoAlterar }: { aoAlterar: (valor: { forma: "individual"; participanteId: string }) => void }) => React.createElement("button", {
      type: "button", onClick: () => aoAlterar({ forma: "individual", participanteId: "" }),
    }, "Selecionar entrevista individual"),
    DetalhesParticipantesAtividade: () => null,
  };
});
vi.mock("@/lib/evidenciasFotograficas.browser", () => ({
  carregarEvidencias: vi.fn(async () => []),
  enviarFotos: vi.fn(async (fotos: unknown[]) => fotos.map(() => "evidencia-mock")),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const respostas = {
  informante: "nao",
  area: "Economia Criativa",
  municipio: "Vitória",
  descricao: "Uma oportunidade identificada no território.",
  tipo: "Inovação de Produto",
};
const registro = {
  id: "registro-1", conectorId: "conector-1", nucleoId: "nucleo-1", tipoId: "mapeamento_oportunidades",
  missaoId: missaoMapeamentoOportunidadesId, data: "2026-12-09", municipio: "Vitória", local: "",
  titulo: "Mapeamento de Oportunidades: rascunho", descricao: "Oportunidade", atores: "", resultados: "",
  observacoes: "", localizacao: "", status: "rascunho", criadoEm: "2026-12-09", missoesRelacionadas: [],
  dadosEspecificos: respostas,
} as unknown as AtividadeRegistrada;

describe("formulário Mapeamento de Oportunidades e Lacunas", () => {
  it("usa a moldura inicial compartilhada e preserva o conteúdo próprio de Oportunidades", () => {
    render(<FormularioMapeamentoOportunidadesLacunas missaoId={missaoMapeamentoOportunidadesId} origem={null} onClose={vi.fn()} />);
    const dialogo = screen.getByRole("dialog");
    const titulo = dialogo.querySelector("h2.font-brand-condensed");
    const cartao = titulo?.closest("section.panel");
    expect(dialogo.className).toContain("max-w-3xl");
    expect(dialogo.className).toContain("p-0");
    expect(dialogo.className).not.toContain("panel");
    expect(cartao?.className).toContain("max-w-3xl");
    expect(titulo?.textContent).toBe("Mapeamento de Oportunidades");
    expect(screen.getByText("Registre as informações da oportunidade, os atores envolvidos e as necessidades de apoio.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Iniciar questionário" })).toBeTruthy();
  });

  it("reabre um rascunho, recupera as respostas e salva pelo registro autenticado existente", async () => {
    const user = userEvent.setup();
    registrar.mockResolvedValue({ atividade: registro, missoesRelacionadas: [] });
    const onClose = vi.fn();
    render(<FormularioMapeamentoOportunidadesLacunas missaoId={missaoMapeamentoOportunidadesId} rascunho={registro} origem={null} onClose={onClose} />);

    expect((screen.getByRole("radio", { name: "Sim" }) as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /Question/ }));
    expect((screen.getByLabelText("Em qual município a oportunidade de inovação está principalmente inserida ou tem maior potencial de aplicação?") as HTMLSelectElement).value).toBe("Vitória");
    expect((screen.getByRole("radio", { name: "Economia Criativa" }) as HTMLInputElement).checked).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /Observações e evidências/ }));
    await user.click(screen.getByRole("button", { name: "Selecionar entrevista individual" }));
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    const [dados, opcoes] = registrar.mock.calls[0] as [Record<string, unknown>, Record<string, unknown>];
    expect(dados).toMatchObject({
      tipoId: "mapeamento_oportunidades", missaoId: missaoMapeamentoOportunidadesId,
      municipio: "Vitória", dadosEspecificos: respostas,
    });
    expect(opcoes).toMatchObject({ rascunho: true, id: "registro-1" });
    expect(dados["formaRealizacao"]).toBe("individual");
    expect(await screen.findByText("Rascunho salvo")).toBeTruthy();
  });

  it("recupera rascunho de Lacunas e limpa setores quando a resposta transversal é escolhida", async () => {
    const user = userEvent.setup();
    const respostasLacuna = {
      informante: "nao", descricao: "Acesso limitado a editais", dimensao: "Financiamento e Fomento",
      territorio: "Estadual: Afeta todo o ES de forma homogênea.",
      setores_transversal: "Sim, afeta mais intensamente os seguintes setores:",
      setores: ["Agroindústria e Agroalimentar"],
    };
    const rascunhoLacuna = { ...registro, missaoId: missaoMapeamentoLacunasId, tipoId: "mapeamento_lacunas", dadosEspecificos: respostasLacuna } as unknown as AtividadeRegistrada;
    registrar.mockResolvedValue({ atividade: { ...rascunhoLacuna, status: "rascunho" }, missoesRelacionadas: [] });
    render(<FormularioMapeamentoOportunidadesLacunas missaoId={missaoMapeamentoLacunasId} rascunho={rascunhoLacuna} origem={null} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /Question/ }));
    expect((screen.getByLabelText(/Descreva, de forma objetiva/) as HTMLTextAreaElement).value).toBe("Acesso limitado a editais");
    expect((screen.getByRole("checkbox", { name: "Agroindústria e Agroalimentar" }) as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole("radio", { name: "Não, é transversal a todos os setores." }));
    fireEvent.click(screen.getByRole("button", { name: /Observações e evidências/ }));
    await user.click(screen.getByRole("button", { name: "Selecionar entrevista individual" }));
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(registrar).toHaveBeenCalledOnce());
    const [dados] = registrar.mock.calls[0] as [Record<string, unknown>];
    expect(dados).toMatchObject({ tipoId: "mapeamento_lacunas", missaoId: missaoMapeamentoLacunasId });
    expect(dados["dadosEspecificos"]).toMatchObject({ setores_transversal: "Não, é transversal a todos os setores." });
    expect(dados["dadosEspecificos"]).not.toHaveProperty("setores");
  });

  it("apresenta o formulário oficial de Lacunas com objetivo, orientação, dimensão e recorte territorial", () => {
    render(<FormularioMapeamentoOportunidadesLacunas missaoId="des-mapeamento-lacunas" origem={null} onClose={vi.fn()} />);
    expect(screen.getAllByText(/Identifique e qualifique lacunas/)).toHaveLength(2);
    expect(screen.getByText(/Identificar, qualificar e priorizar as principais lacunas/)).toBeTruthy();
    expect(screen.getByText(/Não há respostas certas ou erradas/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    fireEvent.click(screen.getByRole("button", { name: /Question/ }));
    expect(screen.getByLabelText(/Procure ser específico/)).toBeTruthy();
    expect(screen.getByRole("group", { name: /dimensão do ecossistema/ })).toBeTruthy();
    expect(screen.getByRole("radio", { name: /Governança e Articulação: Falta de coordenação/ })).toBeTruthy();
    expect(screen.getByRole("group", { name: /recorte territorial/ })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Não, é transversal a todos os setores." })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Sim, afeta mais intensamente os seguintes setores:" })).toBeTruthy();
  });
});
