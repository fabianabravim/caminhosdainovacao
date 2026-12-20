import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { z } from "zod";
import { FormularioGestoresPublicos } from "@/components/jornada/FormularioGestoresPublicos";
import { FormularioSetorProdutivo } from "@/components/jornada/FormularioSetorProdutivo";
import { FormularioInstituicoesPesquisa } from "@/components/jornada/FormularioInstituicoesPesquisa";
import { FormularioInovadores } from "@/components/jornada/FormularioInovadores";
import { identificacaoRecebidaOuvir, listaParticipantesOuvir } from "@/data/participantesOuvir";
import { rascunhoOuvirEntradaSchema } from "@/lib/ouvir.entrada";
import { mensagemErroOuvir, mensagensErroOuvir } from "@/lib/mensagemErroOuvir";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

/*
 * Fluxo de rascunho do OUVIR com os formulários reais, o seletor real de Conectores
 * e a validação real de entrada do servidor (rascunhoOuvirEntradaSchema). Só a
 * chamada de rede é simulada: o "banco" aplica o mesmo efeito do gatilho da
 * migration 20261217000000 (participantes_ids → participantes [{id, nome, nucleo}],
 * autor primeiro). Não há mock do contexto de registro de atividades.
 */

const AUTOR = "00000000-0000-4000-8000-0000000000a1";
const ENTREVISTA_ID = "00000000-0000-4000-8000-0000000000e1";
const diretorio = [
  { id: AUTOR, nome: "Keliane Autora", nucleo: "Serra e Fundão", tipo: "perfil" as const },
  { id: "00000000-0000-4000-8000-0000000000b2", nome: "Bruno Participante", nucleo: "Vitória", tipo: "perfil" as const },
  { id: "00000000-0000-4000-8000-0000000000c3", nome: "Carla Participante", nucleo: "Linhares", tipo: "perfil" as const },
];
const [, BRUNO, CARLA] = diretorio.map(({ id }) => id);

const mocks = vi.hoisted(() => ({
  salvar: vi.fn(),
  enviar: vi.fn(),
  salvarVinculos: vi.fn(),
  banco: null as Record<string, unknown> | null,
  enviados: [] as Array<Record<string, unknown>>,
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: diretorio, isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/ouvir.functions", () => ({
  salvarRascunhoOuvir: mocks.salvar,
  enviarEntrevistaOuvir: mocks.enviar,
  listarResponsaveisEntrevistaOuvir: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ upload: vi.fn() }) } } }));
vi.mock("@/components/jornada/MunicipioNucleoSelect", () => ({ MunicipioNucleoSelect: () => null }));
vi.mock("@/hooks/use-evidencias-entrevista-ouvir", () => ({
  useEvidenciasEntrevistaOuvir: () => ({
    evidencias: [], carregando: false, erro: false, recarregar: vi.fn(), salvarVinculos: mocks.salvarVinculos,
    fotos: { fotos: [], progresso: null, erro: undefined, alterar: vi.fn(), enviar: vi.fn().mockResolvedValue([]) },
  }),
}));

/** Efeito do gatilho do banco: converte participantes_ids em snapshot e remove a entrada. */
function gatilhoBanco(identificacao: Record<string, unknown>, anterior: Record<string, unknown> | null) {
  const { participantes_ids: ids, ...resto } = identificacao;
  const snapshot = (id: string) => {
    const conector = diretorio.find((item) => item.id === id)!;
    return { id: conector.id, nome: conector.nome, nucleo: conector.nucleo };
  };
  const outros = Array.isArray(ids)
    ? (ids as string[])
    : resto["forma_realizacao"] === "dupla" ? listaParticipantesOuvir(anterior, AUTOR).map(({ id }) => id).filter((id) => id !== AUTOR) : [];
  return { ...resto, participantes: [snapshot(AUTOR), ...outros.map(snapshot)] };
}

function servidorSimulado() {
  mocks.salvar.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
    mocks.enviados.push(data);
    const entrada = rascunhoOuvirEntradaSchema.parse(data); // mesma validação do servidor
    const identificacao = identificacaoRecebidaOuvir(entrada.identificacao, AUTOR);
    mocks.banco = gatilhoBanco(identificacao, mocks.banco);
    return { entrevista_id: ENTREVISTA_ID, versao: mocks.enviados.length };
  });
}

function entrevistaDoBanco(identificacao: Record<string, unknown>): EntrevistaOuvir {
  return {
    id: ENTREVISTA_ID, conector_id: AUTOR, nucleo_id: "serra", instrumento: "inovadores", status: "rascunho",
    versao_atual: 1, criado_em: "2026-12-18T12:00:00Z", atualizado_em: "2026-12-18T12:00:00Z",
    resposta: {
      id: "00000000-0000-4000-8000-0000000000f1", entrevista_id: ENTREVISTA_ID, versao: 1, versao_instrumento: "1.0",
      identificacao: identificacao as Record<string, string>, respostas: {}, caderno_campo: "Nota", status: "rascunho", enviado_em: null, criado_em: "2026-12-18T12:00:00Z",
    },
    historicoRespostas: [], avaliacoes: [],
  };
}

const formularios = [
  ["Gestores Públicos", FormularioGestoresPublicos],
  ["Setor Produtivo", FormularioSetorProdutivo],
  ["Instituições de Pesquisa", FormularioInstituicoesPesquisa],
  ["Inovadores", FormularioInovadores],
] as const;

function ultimaIdentificacaoEnviada() {
  return mocks.enviados.at(-1)?.["identificacao"] as Record<string, unknown>;
}

beforeEach(() => {
  mocks.banco = null;
  mocks.enviados = [];
  servidorSimulado();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("OUVIR — rascunho com participantes", () => {
  it("salva rascunho novo com dois outros Conectores enviando apenas participantes_ids", async () => {
    const aoConcluir = vi.fn();
    render(<FormularioInovadores nucleoId="serra" userId={AUTOR} entrevista={undefined} onCancel={vi.fn()} onComplete={aoConcluir} />);
    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    fireEvent.change(screen.getByLabelText(/Forma de realização/) as HTMLSelectElement, { target: { value: "dupla" } });
    const seletor = screen.getByRole("combobox", { name: "Conectores que participaram com você" });
    fireEvent.change(seletor, { target: { value: BRUNO } });
    fireEvent.change(seletor, { target: { value: CARLA } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(aoConcluir).toHaveBeenCalledOnce());
    const enviada = ultimaIdentificacaoEnviada();
    expect(enviada["participantes_ids"]).toEqual([BRUNO, CARLA]);
    expect("participantes" in enviada).toBe(false);
    expect(listaParticipantesOuvir(mocks.banco).map(({ id }) => id)).toEqual([AUTOR, BRUNO, CARLA]);
  });

  it.each(formularios)("reabre em %s um rascunho com participantes em array e salva de novo sem reenviar o snapshot", async (_nome, Formulario) => {
    mocks.banco = gatilhoBanco({ forma_realizacao: "dupla", entrevistado: "Pessoa", participantes_ids: [BRUNO, CARLA] }, null);
    const aoConcluir = vi.fn();
    render(<Formulario nucleoId="serra" userId={AUTOR} entrevista={entrevistaDoBanco(mocks.banco)} onCancel={vi.fn()} onComplete={aoConcluir} />);
    expect(screen.getByText("Bruno Participante — Núcleo Vitória")).toBeTruthy();
    expect(screen.getByText("Carla Participante — Núcleo Linhares")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(aoConcluir).toHaveBeenCalledOnce());
    const enviada = ultimaIdentificacaoEnviada();
    expect("participantes" in enviada).toBe(false);
    expect(enviada["participantes_ids"]).toEqual([BRUNO, CARLA]);
    expect(enviada["entrevistado"]).toBe("Pessoa");
    expect(listaParticipantesOuvir(mocks.banco).map(({ id }) => id)).toEqual([AUTOR, BRUNO, CARLA]);
    expect(screen.queryByText(/invalid_type|Expected string/)).toBeNull();
  });

  it("reabre rascunho antigo com participantes em texto e salva sem quebrar", async () => {
    const antigo = { forma_realizacao: "individual", entrevistado: "Pessoa", participantes: "Nomes digitados antigamente", responsavel_1_id: AUTOR, responsavel_1_nome: "Keliane Autora" };
    mocks.banco = antigo;
    const aoConcluir = vi.fn();
    render(<FormularioGestoresPublicos nucleoId="serra" userId={AUTOR} entrevista={entrevistaDoBanco(antigo)} onCancel={vi.fn()} onComplete={aoConcluir} />);
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(aoConcluir).toHaveBeenCalledOnce());
    const enviada = ultimaIdentificacaoEnviada();
    expect("participantes" in enviada).toBe(false);
    expect("participantes_ids" in enviada).toBe(false);
    expect(enviada["entrevistado"]).toBe("Pessoa");
    expect(listaParticipantesOuvir(mocks.banco).map(({ id }) => id)).toEqual([AUTOR]);
  });

  it("salva entrevista individual sem participantes_ids e sem participantes", async () => {
    const aoConcluir = vi.fn();
    render(<FormularioSetorProdutivo nucleoId="serra" userId={AUTOR} entrevista={undefined} onCancel={vi.fn()} onComplete={aoConcluir} />);
    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    fireEvent.change(screen.getByLabelText(/Forma de realização/) as HTMLSelectElement, { target: { value: "individual" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(aoConcluir).toHaveBeenCalledOnce());
    const enviada = ultimaIdentificacaoEnviada();
    expect(enviada["forma_realizacao"]).toBe("individual");
    expect("participantes_ids" in enviada).toBe(false);
    expect("participantes" in enviada).toBe(false);
    expect(listaParticipantesOuvir(mocks.banco).map(({ id }) => id)).toEqual([AUTOR]);
  });

  it("mostra mensagem amigável, e não o JSON de validação, quando o servidor rejeita o rascunho", async () => {
    const tecnico = z.object({ identificacao: z.record(z.string()) }).safeParse({ identificacao: { participantes: [{ id: AUTOR }] } });
    mocks.salvar.mockRejectedValue(new Error(JSON.stringify(tecnico.success ? [] : tecnico.error.issues)));
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render(<FormularioInovadores nucleoId="serra" userId={AUTOR} entrevista={entrevistaDoBanco({ forma_realizacao: "individual", entrevistado: "Pessoa Sigilosa" })} onCancel={vi.fn()} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    expect(await screen.findByText(mensagensErroOuvir.rascunho)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/invalid_type|Expected string|\[\{/);
    for (const chamada of aviso.mock.calls) expect(JSON.stringify(chamada)).not.toContain("Pessoa Sigilosa");
    aviso.mockRestore();
  });
});

describe("entrada do servidor do OUVIR", () => {
  const base = { entrevistaId: null, instrumento: "inovadores", nucleoId: "serra", respostas: {}, cadernoCampo: "", versaoInstrumento: "1.0" };

  it("aceita participantes_ids, snapshot em array e texto legado; rejeita formato inválido", () => {
    expect(rascunhoOuvirEntradaSchema.safeParse({ ...base, identificacao: { forma_realizacao: "dupla", participantes_ids: [BRUNO] } }).success).toBe(true);
    expect(rascunhoOuvirEntradaSchema.safeParse({ ...base, identificacao: { participantes: [{ id: AUTOR, nome: "A", nucleo: "Serra" }] } }).success).toBe(true);
    expect(rascunhoOuvirEntradaSchema.safeParse({ ...base, identificacao: { participantes: "texto legado" } }).success).toBe(true);
    expect(rascunhoOuvirEntradaSchema.safeParse({ ...base, identificacao: { participantes: [1, 2] } }).success).toBe(false);
    expect(rascunhoOuvirEntradaSchema.safeParse({ ...base, identificacao: { municipio: ["Serra"] } }).success).toBe(false);
  });

  it("descarta o snapshot recebido e, se faltar participantes_ids, extrai os outros Conectores dele", () => {
    const snapshot = [{ id: AUTOR, nome: "A", nucleo: "S" }, { id: BRUNO, nome: "B", nucleo: "V" }];
    expect(identificacaoRecebidaOuvir({ forma_realizacao: "dupla", participantes: snapshot }, AUTOR)).toEqual({ forma_realizacao: "dupla", participantes_ids: [BRUNO] });
    expect(identificacaoRecebidaOuvir({ forma_realizacao: "dupla", participantes: snapshot, participantes_ids: [CARLA] }, AUTOR)).toEqual({ forma_realizacao: "dupla", participantes_ids: [CARLA] });
    expect(identificacaoRecebidaOuvir({ forma_realizacao: "individual", participantes: snapshot }, AUTOR)).toEqual({ forma_realizacao: "individual" });
    expect(identificacaoRecebidaOuvir({ forma_realizacao: "individual", participantes: "texto legado" }, AUTOR)).toEqual({ forma_realizacao: "individual" });
  });

  it("mantém mensagens de regra de negócio e troca as técnicas pela padrão", () => {
    expect(mensagemErroOuvir(new Error("Adicione ao menos um outro Conector à entrevista."), mensagensErroOuvir.rascunho)).toBe("Adicione ao menos um outro Conector à entrevista.");
    expect(mensagemErroOuvir(new Error('[{"code":"invalid_type","expected":"string","received":"array","path":["identificacao","participantes"]}]'), mensagensErroOuvir.rascunho)).toBe(mensagensErroOuvir.rascunho);
    expect(mensagemErroOuvir(new Error("[OUVIR:entrevistas] code=PGRST301 message=x"), mensagensErroOuvir.envio)).toBe(mensagensErroOuvir.envio);
    expect(mensagemErroOuvir(new Error("new row violates row-level security policy"), mensagensErroOuvir.rascunho)).toBe(mensagensErroOuvir.rascunho);
    expect(mensagemErroOuvir("falha", mensagensErroOuvir.rascunho)).toBe(mensagensErroOuvir.rascunho);
  });
});
