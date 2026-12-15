import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MinhasAtividades } from "./MinhasAtividades";
import type { AtividadeRegistrada } from "@/types";

const estado = vi.hoisted(() => ({ atividades: [] as AtividadeRegistrada[] }));

vi.mock("@/context/meuNucleoBase", () => ({
  useMeuNucleo: () => ({ atividades: estado.atividades, atividadesCompartilhadas: [], perfil: { userId: "conector-1" } }),
}));
vi.mock("@/components/jornada/registroAtividadeBase", () => ({ useRegistroAtividade: () => ({ abrir: vi.fn() }) }));
vi.mock("@/components/jornada/EvidenciasFotograficas", () => ({ ConsultarEvidenciasFotograficas: () => null }));
vi.mock("@/components/jornada/ParticipantesAtividade", () => ({ DetalhesParticipantesAtividade: () => null }));
vi.mock("@/components/jornada/FormularioMapeamentoOportunidadesLacunas", () => ({ RespostasMapeamentoOportunidadesLacunas: () => null }));
vi.mock("@/components/jornada/FormularioArticulacoesRealizadas", () => ({ RespostasArticulacao: () => null }));

afterEach(() => {
  cleanup();
  estado.atividades = [];
});

function atividade(status: AtividadeRegistrada["status"]): AtividadeRegistrada {
  return {
    id: "art-1", conectorId: "conector-1", tipoId: "articulacoes_realizadas",
    missaoId: "tra-articulacoes-realizadas", fonteContribuicao: "articulacoes_realizadas",
    status, criadoEm: "2026-12-10T12:00:00.000Z", data: "2026-12-10", municipio: "Serra",
    local: "", titulo: "Reunião de articulação", descricao: "", atores: "", resultados: "",
    observacoes: "", localizacao: "", missoesRelacionadas: ["tra-articulacoes-realizadas"],
  };
}

describe("pontuação de Articulações Realizadas no histórico", () => {
  it("mostra +50 XP quando o registro está aprovado", () => {
    estado.atividades = [atividade("aprovada")];
    render(<MinhasAtividades />);
    expect(screen.getByText("+50 XP")).toBeTruthy();
  });

  it.each(["rascunho", "em_validacao", "ajustes_solicitados"] as const)("não concede pontos no status %s", (status) => {
    estado.atividades = [atividade(status)];
    render(<MinhasAtividades />);
    expect(screen.queryByText("+50 XP")).toBeNull();
  });

  it("não aplica a pontuação da missão a outras atividades aprovadas", () => {
    estado.atividades = [{ ...atividade("aprovada"), tipoId: "articulacao", missaoId: "con-articulacao" }];
    render(<MinhasAtividades />);
    expect(screen.queryByText("+50 XP")).toBeNull();
  });
});
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: vi.fn(), limparRascunhosComArquivosPendentes: vi.fn(async () => ({ limpezaCompleta: true })) }));
