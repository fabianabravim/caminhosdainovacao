import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FormUsuario } from "./admin";

afterEach(cleanup);

const nucleos = [{ id: "serra", nome: "Serra e Fundão" }];

function preencherIdentificacao(email = "conector.teste@example.org") {
  fireEvent.change(screen.getByLabelText("Nome completo"), { target: { value: "Conector Teste" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: email } });
}

function salvar() {
  fireEvent.submit(screen.getByRole("button", { name: "Salvar" }).closest("form")!);
}

function renderForm(usuario: Parameters<typeof FormUsuario>[0]["usuario"], onSalvar: Parameters<typeof FormUsuario>[0]["onSalvar"]) {
  return render(<Dialog open><DialogContent><FormUsuario usuario={usuario} nucleos={nucleos} onSalvar={onSalvar} /></DialogContent></Dialog>);
}

describe("FormUsuario authorization", () => {
  it("does not render password fields or submit credential data", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    expect(screen.queryByLabelText(/senha/i)).toBeNull();
    preencherIdentificacao();
    fireEvent.change(screen.getByLabelText(/Territorial/), { target: { value: "serra" } });
    salvar();
    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith({
      nome: "Conector Teste", email: "conector.teste@example.org", papel: "CONECTOR", nucleoId: "serra", abrangenciaGlobalTeste: false,
    }));
  });

  it("allows the global test connector without a fixed nucleus", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    fireEvent.click(screen.getByRole("checkbox", { name: /Conector de teste com/ }));
    const nucleo = screen.getByLabelText(/Territorial/) as HTMLSelectElement;
    expect(nucleo.disabled).toBe(true);
    preencherIdentificacao("conector.caminhosdainovacao@gmail.com");
    salvar();
    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith({
      nome: "Conector Teste", email: "conector.caminhosdainovacao@gmail.com", papel: "CONECTOR", nucleoId: null, abrangenciaGlobalTeste: true,
    }));
  });

  it("requires a nucleus for a regular connector and keeps other roles nucleus-optional", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    preencherIdentificacao();
    salvar();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(onSalvar).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Territorial/), { target: { value: "serra" } });
    salvar();
    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith({
      nome: "Conector Teste", email: "conector.teste@example.org", papel: "CONECTOR", nucleoId: "serra", abrangenciaGlobalTeste: false,
    }));
  });

  it("authorizes Coordination without a nucleus", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    fireEvent.change(screen.getByLabelText("Papel"), { target: { value: "COORDENACAO" } });
    preencherIdentificacao();
    salvar();
    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith({
      nome: "Conector Teste", email: "conector.teste@example.org", papel: "COORDENACAO", nucleoId: null, abrangenciaGlobalTeste: false,
    }));
  });

  it("preserves an existing global test authorization while editing", async () => {
    const onSalvar = vi.fn(async () => {});
    const usuario = {
      id: "autorizacao-1", nome: "Conector Teste", email: "conector.caminhosdainovacao@gmail.com",
      papel: "CONECTOR", nucleoId: null, abrangenciaGlobalTeste: true, acessoCriado: false, souEu: false,
    } as never;
    renderForm(usuario, onSalvar);
    expect((screen.getByRole("checkbox", { name: /Conector de teste com/ }) as HTMLInputElement).checked).toBe(true);
    salvar();
    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({
      id: "autorizacao-1", papel: "CONECTOR", nucleoId: null, abrangenciaGlobalTeste: true,
    })));
  });
});
