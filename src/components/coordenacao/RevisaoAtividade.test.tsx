import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, invalidateQueries } = vi.hoisted(() => ({ rpc: vi.fn(), invalidateQueries: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return { ...actual, useQueryClient: () => ({ invalidateQueries }) };
});

import { RevisaoAtividade } from "@/components/coordenacao/RevisaoAtividade";

const registro = {
  id: "atividade-1", tipo: "atividade" as const, missaoId: "des-mapeamento-lacunas", titulo: "Mapeamento de Lacunas",
  status: "pendente_validacao", nucleoId: "n1", conectorId: "c1", enviadoEm: "2026-12-17", jornada: "traduzir" as const,
};

describe("revisão de atividade pela Central", () => {
  afterEach(cleanup);
  beforeEach(() => { rpc.mockReset().mockResolvedValue({ error: null }); invalidateQueries.mockReset(); });

  it.each([
    ["Aprovar", true],
    ["Solicitar ajustes", false],
  ])("confirma %s usando o argumento p_aprovar=%s", async (rotulo, aprovar) => {
    const user = userEvent.setup();
    render(<RevisaoAtividade registro={registro} />);
    expect((screen.getAllByLabelText("Motivo dos ajustes")[0] as HTMLTextAreaElement).disabled).toBe(true);
    expect(screen.getByText(/O Conector verá apenas a situação Ajustes solicitados/)).not.toBeNull();
    await user.click(screen.getByRole("button", { name: rotulo }));
    expect(screen.getByRole("alertdialog")).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("revisar_atividade_conector", { p_id: registro.id, p_aprovar: aprovar }));
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["coordenacao", "central-aprovacoes", "atividades"] });
  });

  it("permite voltar sem chamar a RPC e mostra os pontos configurados", async () => {
    const user = userEvent.setup();
    render(<RevisaoAtividade registro={registro} />);
    expect(screen.getAllByText(/40 XP/).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Aprovar" }));
    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(rpc).not.toHaveBeenCalled();
  });
});
