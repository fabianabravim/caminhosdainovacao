import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CancelarRascunho } from "./CancelarRascunho";

const { cancelar } = vi.hoisted(() => ({ cancelar: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/rascunhos.functions", () => ({ cancelarRascunhoFormulario: cancelar }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("CancelarRascunho", () => {
  it("aguarda confirmação antes de cancelar e informa que a limpeza continua pendente", async () => {
    cancelar.mockResolvedValue({ cancelado: true, limpezaCompleta: false });
    const aoConcluir = vi.fn();
    render(<CancelarRascunho tipo="atividade" registroId="11111111-1111-4111-8111-111111111111" aoConcluir={aoConcluir} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar rascunho" }));
    expect(cancelar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(cancelar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar rascunho" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));
    await waitFor(() => expect(cancelar).toHaveBeenCalledWith({ data: {
      tipo: "atividade", registroId: "11111111-1111-4111-8111-111111111111",
    } }));
    expect(aoConcluir).toHaveBeenCalledWith(false);
  });

  it("mantém o formulário no diálogo e exibe a falha retornada pelo servidor", async () => {
    cancelar.mockRejectedValue(new Error("Somente rascunhos próprios podem ser cancelados."));
    render(<CancelarRascunho tipo="suporte" registroId="22222222-2222-4222-8222-222222222222" aoConcluir={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar rascunho" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Somente rascunhos próprios podem ser cancelados.");
  });

  it.each(["ambiente", "suporte"] as const)("envia ao servidor o tipo correto ao cancelar rascunho de %s", async (tipo) => {
    cancelar.mockResolvedValue({ cancelado: true, limpezaCompleta: true });
    const registroId = "33333333-3333-4333-8333-333333333333";
    render(<CancelarRascunho tipo={tipo} registroId={registroId} aoConcluir={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar rascunho" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));

    await waitFor(() => expect(cancelar).toHaveBeenCalledWith({ data: { tipo, registroId } }));
  });
});
