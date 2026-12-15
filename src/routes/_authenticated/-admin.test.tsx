import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FormUsuario } from "./admin";

afterEach(cleanup);

const nucleos = [{ id: "serra", nome: "Serra" }];

function preencherIdentificacao(email = "conector.teste@example.org") {
  fireEvent.change(screen.getByLabelText("Nome completo"), { target: { value: "Conector Teste" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Senha inicial"), { target: { value: "Senha-Local-Segura-2026" } });
  fireEvent.change(screen.getByLabelText("Confirmar senha"), { target: { value: "Senha-Local-Segura-2026" } });
}

function salvar() {
  fireEvent.submit(screen.getByRole("button", { name: "Salvar" }).closest("form")!);
}

function renderForm(usuario: Parameters<typeof FormUsuario>[0]["usuario"], onSalvar: Parameters<typeof FormUsuario>[0]["onSalvar"]) {
  return render(<Dialog open><DialogContent><FormUsuario usuario={usuario} nucleos={nucleos} onSalvar={onSalvar} /></DialogContent></Dialog>);
}

describe("FormUsuario — autorização territorial", () => {
  it("permite criar CONECTOR global sem Núcleo e envia a flag ao servidor", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);

    const global = screen.getByRole("checkbox", { name: /Conector de teste com abrangência global/ });
    fireEvent.click(global);
    const nucleo = screen.getByLabelText("Núcleo Territorial") as HTMLSelectElement;
    expect(nucleo.disabled).toBe(true);
    expect(nucleo.value).toBe("");

    preencherIdentificacao("conector.caminhosdainovacao@gmail.com");
    salvar();
    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith({
      nome: "Conector Teste",
      email: "conector.caminhosdainovacao@gmail.com",
      papel: "CONECTOR",
      nucleoId: null,
      abrangenciaGlobalTeste: true,
      senhaInicial: "Senha-Local-Segura-2026",
    }));
  });

  it("exige Núcleo para CONECTOR comum e aceita CONECTOR comum com Núcleo", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    preencherIdentificacao();

    salvar();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Selecione um Núcleo/);
    expect(onSalvar).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Núcleo Territorial"), { target: { value: "serra" } });
    salvar();
    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({
      papel: "CONECTOR", nucleoId: "serra", abrangenciaGlobalTeste: false, senhaInicial: "Senha-Local-Segura-2026",
    })));
  });

  it("desmarcar abrangência global sem escolher Núcleo volta a bloquear o envio", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    const global = screen.getByRole("checkbox", { name: /Conector de teste com abrangência global/ });
    fireEvent.click(global);
    fireEvent.click(global);
    preencherIdentificacao();
    salvar();

    expect((await screen.findByRole("alert")).textContent).toMatch(/Selecione um Núcleo/);
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it("mantém as regras de outros papéis sem Núcleo", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    fireEvent.change(screen.getByLabelText("Papel"), { target: { value: "COORDENACAO" } });
    preencherIdentificacao();
    salvar();

    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({
      papel: "COORDENACAO", nucleoId: null, abrangenciaGlobalTeste: false, senhaInicial: "Senha-Local-Segura-2026",
    })));
  });

  it("edita autorização global sem Núcleo preservando a flag", async () => {
    const onSalvar = vi.fn(async () => {});
    const usuario = {
      id: "autorizacao-1", nome: "Conector Teste", email: "conector.caminhosdainovacao@gmail.com",
      papel: "CONECTOR", nucleoId: null, abrangenciaGlobalTeste: true,
      acessoCriado: false, souEu: false,
    } as never;
    renderForm(usuario, onSalvar);
    expect((screen.getByRole("checkbox", { name: /Conector de teste com abrangência global/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Núcleo Territorial") as HTMLSelectElement).disabled).toBe(true);
    salvar();

    await waitFor(() => expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({
      id: "autorizacao-1", papel: "CONECTOR", nucleoId: null, abrangenciaGlobalTeste: true,
    })));
  });

  it("recusa senhas diferentes sem chamar o salvamento", async () => {
    const onSalvar = vi.fn(async () => {});
    renderForm(null, onSalvar);
    fireEvent.change(screen.getByLabelText("Papel"), { target: { value: "COORDENACAO" } });
    preencherIdentificacao();
    fireEvent.change(screen.getByLabelText("Confirmar senha"), { target: { value: "Outra-Senha-Local-2026" } });
    salvar();

    expect((await screen.findByRole("alert")).textContent).toMatch(/não coincidem/);
    expect(onSalvar).not.toHaveBeenCalled();
  });
});
