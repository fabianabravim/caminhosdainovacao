import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe, expect, it, vi } from "vitest";
import { SeletorConectoresParticipantes } from "@/components/jornada/SeletorConectoresParticipantes";

const opcoes = [
  { id: "a", nome: "Ana", nucleo: "Serra e Fundão", tipo: "perfil" as const },
  { id: "b", nome: "Bia", nucleo: "Vitória", tipo: "perfil" as const },
  { id: "c", nome: "Caio", nucleo: "Linhares", tipo: "perfil" as const },
  { id: "d", nome: "Davi", nucleo: "Serra e Fundão", tipo: "perfil" as const },
  { id: "e", nome: "Eva", nucleo: "Vitória", tipo: "perfil" as const },
];
const defaults = { ids: [] as string[], opcoes, carregando: false, erro: false, tentarNovamente: vi.fn(), aoAlterar: vi.fn() };
afterEach(cleanup);

describe("SeletorConectoresParticipantes", () => {
  it("adiciona e remove chips; exclui quem já foi escolhido do select", () => {
    const aoAlterar = vi.fn();
    const { rerender } = render(<SeletorConectoresParticipantes {...defaults} aoAlterar={aoAlterar} />);
    const select = screen.getByRole("combobox", { name: /Conectores que participaram com você/i });
    fireEvent.change(select, { target: { value: "b" } });
    expect(aoAlterar).toHaveBeenCalledWith(["b"]);
    rerender(<SeletorConectoresParticipantes {...defaults} ids={["b"]} />);
    expect(screen.getByRole("button", { name: "Remover Bia" })).toBeTruthy();
    expect(within(screen.getByRole("combobox")).queryByRole("option", { name: /Bia/ })).toBeNull();
  });

  it("desabilita a lista quando quatro adicionais foram selecionados", () => {
    render(<SeletorConectoresParticipantes {...defaults} ids={["a", "b", "c", "d"]} />);
    expect(screen.getByText("4 de 4")).toBeTruthy();
    expect(screen.getByText("Limite de 4 Conectores adicionais atingido.")).toBeTruthy();
    expect((screen.getByRole("combobox") as HTMLSelectElement).disabled).toBe(true);
  });

  it("apresenta carregamento, erro com tentativa e lista vazia", () => {
    const tentarNovamente = vi.fn();
    const { rerender } = render(<SeletorConectoresParticipantes {...defaults} carregando />);
    expect(screen.getByText("Carregando Conectores…")).toBeTruthy();
    rerender(<SeletorConectoresParticipantes {...defaults} erro tentarNovamente={tentarNovamente} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(tentarNovamente).toHaveBeenCalledOnce();
    rerender(<SeletorConectoresParticipantes {...defaults} opcoes={[]} />);
    expect(screen.getByText("Nenhum Conector disponível.")).toBeTruthy();
  });
});
