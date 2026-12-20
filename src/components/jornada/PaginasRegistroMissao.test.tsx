import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConteudoArticulacoesRealizadas, ConteudoMapeamentoLacunas } from "./PaginasRegistroMissao";
import { FormularioArticulacoesRealizadas } from "./FormularioArticulacoesRealizadas";
import { FormularioMapeamentoOportunidadesLacunas } from "./FormularioMapeamentoOportunidadesLacunas";
import { categoriasArticulacao } from "@/data/articulacoesRealizadas";
import { missaoMapeamentoLacunasId } from "@/data/mapeamentoOportunidadesLacunas";
import type { AtividadeRegistrada } from "@/types";

const estado = vi.hoisted(() => ({
  atividades: [] as AtividadeRegistrada[],
  carregadas: true,
  registrar: vi.fn(),
  navegar: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => estado.navegar }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({
  data: { responsavel: { id: "conector-1", nome: "Autora", nucleo: "Serra" }, opcoes: [{ id: "conector-2", nome: "Maria Silva", nucleo: "Serra" }] },
  isPending: false, isError: false, refetch: vi.fn(),
}) }));
vi.mock("@/context/meuNucleoBase", () => ({ useMeuNucleo: () => ({
  perfil: { userId: "conector-1" }, registrarAtividade: estado.registrar,
  atividades: estado.atividades, atividadesCarregadas: estado.carregadas,
}) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: vi.fn(() => ({ upload: vi.fn(), createSignedUrl: vi.fn() })) } } }));
vi.mock("@/lib/evidenciasFotograficas.browser", () => ({
  carregarEvidencias: vi.fn(async () => []),
  enviarFotos: vi.fn(async (fotos: unknown[]) => fotos.map(() => "evidencia-mock")),
}));

beforeEach(() => {
  estado.atividades = [];
  estado.carregadas = true;
  estado.registrar.mockImplementation(async (_dados: unknown, opcoes?: { rascunho?: boolean; id?: string }) => ({
    atividade: { id: opcoes?.id ?? "novo", status: opcoes?.rascunho ? "rascunho" : "em_validacao" }, missoesRelacionadas: [],
  }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const base = {
  conectorId: "conector-1", nucleoId: "serra", data: "2026-12-09", municipio: "", local: "", descricao: "", atores: "",
  resultados: "", observacoes: "", localizacao: "", criadoEm: "2026-12-09", missoesRelacionadas: [], evidenciasIds: [],
  formaRealizacao: "individual" as const, conectorParticipanteId: null, participantesAdicionaisIds: [],
};
const lacuna = (status: AtividadeRegistrada["status"], extra: Partial<AtividadeRegistrada> = {}): AtividadeRegistrada => ({
  ...base, id: "lacuna-1", tipoId: "mapeamento_lacunas", missaoId: missaoMapeamentoLacunasId, status,
  titulo: "Mapeamento de Lacunas: Falta de crédito", dadosEspecificos: { informante: "nao", descricao: "Falta de crédito para inovação", cadernoCampo: "Caderno da lacuna" },
  ...extra,
});
const articulacao = (status: AtividadeRegistrada["status"], extra: Partial<AtividadeRegistrada> = {}): AtividadeRegistrada => ({
  ...base, id: "articulacao-1", tipoId: "articulacoes_realizadas", missaoId: "tra-articulacoes-realizadas", status,
  titulo: "Outros: Oficina", dadosEspecificos: { categoria: categoriasArticulacao[4], titulo_atividade: "Oficina", cadernoCampo: "Caderno da articulação", pesquisadores: [] },
  ...extra,
});
const nav = () => screen.getByRole("navigation", { name: "Etapas do questionário" });
const etapas = () => within(nav()).getAllByRole("button").map(({ textContent }) => textContent);

describe("página Mapeamento de Lacunas", () => {
  it("abre pelo cartão de introdução de Lacunas, com etapas e rodapé iguais aos de Oportunidades", async () => {
    const user = userEvent.setup();
    render(<ConteudoMapeamentoLacunas />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "Mapeamento de Lacunas" })).toBeTruthy();
    expect(screen.getByText("Identifique e qualifique lacunas que limitam a inovação.")).toBeTruthy();
    expect(screen.getByText("Instruções para preenchimento")).toBeTruthy();
    expect(screen.getByText("Objetivo:")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    expect(etapas()).toEqual(["1Informante", "2Questionário", "3Observações e evidências"]);
    for (const nome of ["Cancelar", "Salvar rascunho"]) expect(screen.getByRole("button", { name: nome })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Avançar/ })).toBeTruthy();
    await user.click(within(nav()).getByRole("button", { name: /Observações e evidências$/ }));
    expect(screen.getByRole("button", { name: /Voltar/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Enviar para revisão" })).toBeTruthy();
  });

  it("Voltar no cartão retorna à Jornada", async () => {
    const user = userEvent.setup();
    render(<ConteudoMapeamentoLacunas />);
    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(estado.navegar).toHaveBeenCalledWith({ to: "/missoes" });
  });

  it.each(["rascunho", "ajustes_solicitados"] as const)("retoma pelo id um registro em %s com os dados preenchidos", async (status) => {
    const user = userEvent.setup();
    estado.atividades = [lacuna(status)];
    render(<ConteudoMapeamentoLacunas id="lacuna-1" />);
    expect(screen.queryByRole("button", { name: "Iniciar questionário" })).toBeNull();
    await user.click(within(nav()).getByRole("button", { name: /Questionário$/ }));
    expect((screen.getByLabelText(/principal lacuna/) as HTMLTextAreaElement).value).toBe("Falta de crédito para inovação");
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(estado.registrar).toHaveBeenCalledOnce());
    expect(estado.registrar.mock.calls[0]?.[1]).toEqual({ rascunho: true, id: "lacuna-1" });
    await user.click(await screen.findByRole("button", { name: "Concluir" }));
    expect(estado.navegar).toHaveBeenCalledWith({ to: "/missoes" });
  });

  it("grava na página o mesmo payload do formulário em diálogo", async () => {
    const user = userEvent.setup();
    estado.atividades = [lacuna("rascunho")];
    const { unmount } = render(<ConteudoMapeamentoLacunas id="lacuna-1" />);
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(estado.registrar).toHaveBeenCalledOnce());
    unmount();
    render(<FormularioMapeamentoOportunidadesLacunas missaoId={missaoMapeamentoLacunasId} rascunho={lacuna("rascunho")} origem={null} onClose={vi.fn()} />);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(estado.registrar).toHaveBeenCalledTimes(2));
    expect(estado.registrar.mock.calls[0]).toEqual(estado.registrar.mock.calls[1]);
  });

  it("mostra carregamento enquanto as atividades não chegam e aviso quando o registro não pode ser retomado", () => {
    estado.carregadas = false;
    const { unmount } = render(<ConteudoMapeamentoLacunas id="lacuna-1" />);
    expect(screen.getByRole("status").textContent).toContain("Carregando registro");
    unmount();
    estado.carregadas = true;
    estado.atividades = [lacuna("em_validacao"), lacuna("rascunho", { id: "de-outro", conectorId: "conector-9" })];
    render(<ConteudoMapeamentoLacunas id="lacuna-1" />);
    expect(screen.getByRole("alert").textContent).toContain("não está disponível para edição");
    cleanup();
    render(<ConteudoMapeamentoLacunas id="de-outro" />);
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});

describe("página Articulações Realizadas", () => {
  it("abre pelo cartão de introdução sem instruções e segue as 5 etapas", async () => {
    const user = userEvent.setup();
    render(<ConteudoArticulacoesRealizadas />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "Articulações Realizadas" })).toBeTruthy();
    expect(screen.getByText("Registre uma atividade realizada pelo projeto, selecione sua categoria e preencha os campos correspondentes.")).toBeTruthy();
    expect(screen.queryByText("Instruções para preenchimento")).toBeNull();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Iniciar questionário/ }));
    expect(etapas()).toEqual(["1Categoria da atividade", "2Campos da categoria", "3Participantes", "4Caderno de Campo", "5Documentos e evidências"]);
    expect((screen.getByRole("button", { name: /Avançar/ }) as HTMLButtonElement).disabled).toBe(true);
    await user.selectOptions(screen.getByLabelText("Categoria da atividade"), categoriasArticulacao[1]);
    await user.click(screen.getByRole("button", { name: /Avançar/ }));
    expect(screen.getByText("Questionário · 2 de 5")).toBeTruthy();
    for (const nome of ["Cancelar", "Salvar rascunho"]) expect(screen.getByRole("button", { name: nome })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Voltar/ })).toBeTruthy();
  });

  it.each(["rascunho", "ajustes_solicitados"] as const)("retoma pelo id um registro em %s com os dados preenchidos", async (status) => {
    const user = userEvent.setup();
    estado.atividades = [articulacao(status)];
    render(<ConteudoArticulacoesRealizadas id="articulacao-1" />);
    expect(screen.queryByRole("button", { name: /Iniciar questionário/ })).toBeNull();
    expect((screen.getByLabelText("Categoria da atividade") as HTMLSelectElement).value).toBe(categoriasArticulacao[4]);
    await user.click(within(nav()).getByRole("button", { name: /Caderno de Campo$/ }));
    expect((screen.getByLabelText(/Caderno de Campo/) as HTMLTextAreaElement).value).toBe("Caderno da articulação");
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(estado.registrar).toHaveBeenCalledOnce());
    expect(estado.registrar.mock.calls[0]?.[1]).toEqual({ rascunho: true, id: "articulacao-1" });
    expect(await screen.findByRole("heading", { name: "Rascunho salvo" })).toBeTruthy();
    expect(screen.getByText("O registro pode ser acompanhado em Minhas atividades.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Concluir" }));
    expect(estado.navegar).toHaveBeenCalledWith({ to: "/missoes" });
  });

  it("grava na página o mesmo payload do formulário em diálogo", async () => {
    const user = userEvent.setup();
    estado.atividades = [articulacao("rascunho")];
    const { unmount } = render(<ConteudoArticulacoesRealizadas id="articulacao-1" />);
    await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(estado.registrar).toHaveBeenCalledOnce());
    unmount();
    render(<FormularioArticulacoesRealizadas rascunho={articulacao("rascunho")} origem={null} onClose={vi.fn()} />);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(estado.registrar).toHaveBeenCalledTimes(2));
    expect(estado.registrar.mock.calls[0]).toEqual(estado.registrar.mock.calls[1]);
    expect(estado.registrar.mock.calls[0]?.[0]).toMatchObject({ tipoId: "articulacoes_realizadas", formaRealizacao: "individual", titulo: "Outros: Oficina" });
  });

  it("não abre para edição registro aprovado, de outra missão ou de outro autor", () => {
    estado.atividades = [
      articulacao("aprovada"),
      lacuna("rascunho", { id: "lacuna-x" }),
      articulacao("rascunho", { id: "de-outro", conectorId: "conector-9" }),
    ];
    for (const id of ["articulacao-1", "lacuna-x", "de-outro"]) {
      render(<ConteudoArticulacoesRealizadas id={id} />);
      expect(screen.getByRole("alert").textContent).toContain("não está disponível para edição");
      cleanup();
    }
  });
});
