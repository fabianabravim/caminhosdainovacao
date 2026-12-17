import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FormularioInovadores } from "@/components/jornada/FormularioInovadores";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

const estado = vi.hoisted(() => ({ payload: null as Record<string, unknown> | null }));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [], isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/ouvir.functions", () => ({
  listarResponsaveisEntrevistaOuvir: vi.fn(),
  salvarRascunhoOuvir: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
    estado.payload = data;
    return { entrevista_id: "00000000-0000-4000-8000-000000000004", versao: 1 };
  }),
  enviarEntrevistaOuvir: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ upload: vi.fn() }) } },
}));

afterEach(cleanup);
beforeEach(() => { estado.payload = null; });

describe("formulário do Instrumento 4 — Inovadores", () => {
  it("permite iniciar, preencher e salvar um rascunho, e recupera as respostas ao reabrir", async () => {
    const props = { nucleoId: "serra", userId: "conector-1", onCancel: vi.fn(), onComplete: vi.fn() };
    const { unmount } = render(<FormularioInovadores {...props} entrevista={undefined} />);

    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    expect(screen.getByText("Roteiro semiestruturado · Instrumento 4")).toBeTruthy();
    expect(screen.queryByLabelText(/GPS/i)).toBeNull();

    fireEvent.change(document.getElementById("in-forma-realizacao") as HTMLSelectElement, { target: { value: "individual" } });
    fireEvent.click(screen.getByRole("button", { name: /Bloco 1/ }));
    expect(document.querySelector("textarea[id='in-in_q1_historia']")).toBeTruthy();
    fireEvent.change(document.getElementById("in-in_q1_historia") as HTMLTextAreaElement, { target: { value: "História preenchida para recuperação" } });
    fireEvent.click(screen.getByRole("button", { name: /Caderno de Campo/ }));
    fireEvent.change(screen.getByLabelText("Caderno de Campo"), { target: { value: "Nota de campo salva" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));

    await waitFor(() => expect(estado.payload).not.toBeNull());
    expect(estado.payload?.["instrumento"]).toBe("inovadores");
    expect(estado.payload?.["nucleoId"]).toBe("serra");
    expect((estado.payload?.["respostas"] as Record<string, string>)["in_q1_historia"]).toBe("História preenchida para recuperação");
    expect(estado.payload?.["cadernoCampo"]).toBe("Nota de campo salva");

    const payload = estado.payload!;
    unmount();
    const entrevistaRecuperada = {
      id: "00000000-0000-4000-8000-000000000004",
      conector_id: "conector-1",
      nucleo_id: "serra",
      instrumento: "inovadores",
      status: "rascunho",
      versao_atual: 1,
      criado_em: "2026-12-09T12:00:00Z",
      atualizado_em: "2026-12-09T12:00:00Z",
      resposta: {
        id: "resposta-4",
        entrevista_id: "00000000-0000-4000-8000-000000000004",
        versao: 1,
        versao_instrumento: "1.0",
        identificacao: payload["identificacao"],
        respostas: payload["respostas"],
        caderno_campo: payload["cadernoCampo"],
        status: "rascunho",
        enviado_em: null,
        criado_em: "2026-12-09T12:00:00Z",
      },
      historicoRespostas: [],
      avaliacoes: [],
    } as EntrevistaOuvir;
    render(<FormularioInovadores {...props} entrevista={entrevistaRecuperada} />);

    fireEvent.click(screen.getByRole("button", { name: /Bloco 1/ }));
    expect((document.getElementById("in-in_q1_historia") as HTMLTextAreaElement).value).toBe("História preenchida para recuperação");
    fireEvent.click(screen.getByRole("button", { name: /Caderno de Campo/ }));
    expect((screen.getByLabelText("Caderno de Campo") as HTMLTextAreaElement).value).toBe("Nota de campo salva");
    fireEvent.click(screen.getByRole("button", { name: /Identificação/ }));
    expect((document.getElementById("in-forma-realizacao") as HTMLSelectElement).value).toBe("individual");
  });
});
