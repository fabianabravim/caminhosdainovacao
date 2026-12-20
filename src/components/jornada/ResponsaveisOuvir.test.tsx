import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { ResponsaveisOuvir } from "@/components/jornada/ResponsaveisOuvir";
import type { IdentificacaoOuvir } from "@/data/participantesOuvir";

const mocks = vi.hoisted(() => ({
  query: {
    data: [] as { id: string; nome: string; nucleo: string; tipo: "perfil" | "autorizacao" }[] | undefined,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  },
}));

const directory = [
  { id: "conector-a", nome: "Maria Silva", nucleo: "Serra e Fundão", tipo: "perfil" as const },
  { id: "conector-b", nome: "João Santos", nucleo: "Vitória", tipo: "perfil" as const },
  { id: "conector-c", nome: "Ana Oliveira", nucleo: "Linhares", tipo: "perfil" as const },
  { id: "conector-d", nome: "Paulo Mendes", nucleo: "Serra e Fundão", tipo: "perfil" as const },
  { id: "conector-e", nome: "Luiza Costa", nucleo: "Vitória", tipo: "perfil" as const },
  { id: "autorizacao", nome: "Sem perfil", nucleo: "Serra e Fundão", tipo: "autorizacao" as const },
];

vi.mock("@tanstack/react-query", () => ({ useQuery: () => mocks.query }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/ouvir.functions", () => ({ listarResponsaveisEntrevistaOuvir: vi.fn() }));

beforeEach(() => {
  mocks.query.data = directory;
  mocks.query.isPending = false;
  mocks.query.isError = false;
  mocks.query.refetch = vi.fn();
});
afterEach(cleanup);

function ResponsaveisInterativos({ inicial, ids = [] }: { inicial: IdentificacaoOuvir; ids?: string[] }) {
  const [identificacao, setIdentificacao] = useState(inicial);
  const [participantesIds, setParticipantesIds] = useState(ids);
  return <ResponsaveisOuvir identificacao={identificacao} aoAlterar={(campo, valor) => setIdentificacao((atual) => ({ ...atual, [campo]: valor }))} userId="conector-a" participantesIds={participantesIds} aoAlterarParticipantes={setParticipantesIds} />;
}

describe("ResponsaveisOuvir", () => {
  it("mantém Individual e identifica o autor", () => {
    render(<ResponsaveisInterativos inicial={{ forma_realizacao: "individual" }} />);
    expect(screen.getByText("Maria Silva — Núcleo Serra e Fundão")).toBeTruthy();
    expect(screen.queryByLabelText("Conectores que participaram com você")).toBeNull();
  });

  it("ordena alfabeticamente e exclui o autor e entradas sem perfil", () => {
    render(<ResponsaveisInterativos inicial={{ forma_realizacao: "dupla" }} />);
    const seletor = screen.getByRole("combobox", { name: "Conectores que participaram com você" }) as HTMLSelectElement;
    expect(seletor.options[0]?.textContent).toBe("Selecione um Conector");
    expect(seletor.options[0]?.disabled).toBe(true);
    expect(Array.from(seletor.options).slice(1).map((opcao) => opcao.textContent)).toEqual([
      "Ana Oliveira — Núcleo Linhares",
      "João Santos — Núcleo Vitória",
      "Luiza Costa — Núcleo Vitória",
      "Paulo Mendes — Núcleo Serra e Fundão",
    ]);
    expect(Array.from(seletor.options).some(({ value }) => value === "conector-a" || value === "autorizacao")).toBe(false);
  });

  it("adiciona o escolhido como chip, limpa o seletor e o remove das opções", () => {
    render(<ResponsaveisInterativos inicial={{ forma_realizacao: "dupla" }} />);
    const seletor = screen.getByRole("combobox", { name: "Conectores que participaram com você" }) as HTMLSelectElement;
    fireEvent.change(seletor, { target: { value: "conector-b" } });
    expect(seletor.value).toBe("");
    expect(screen.getByText("1 de 4")).toBeTruthy();
    expect(screen.getByText("João Santos — Núcleo Vitória")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remover João Santos" })).toBeTruthy();
    expect(Array.from(seletor.options).some(({ value }) => value === "conector-b")).toBe(false);

    fireEvent.change(seletor, { target: { value: "conector-c" } });
    expect(screen.getByText("2 de 4")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remover João Santos" }));
    expect(screen.getByText("1 de 4")).toBeTruthy();
    expect(Array.from(seletor.options).some(({ value }) => value === "conector-b")).toBe(true);
  });

  it("desabilita o seletor e informa o limite ao chegar a quatro participantes adicionais", () => {
    render(<ResponsaveisInterativos inicial={{ forma_realizacao: "dupla" }} ids={["conector-b", "conector-c", "conector-d", "conector-e"]} />);
    expect(screen.getByText("4 de 4")).toBeTruthy();
    expect(screen.getByText("Limite de 4 Conectores adicionais atingido.")).toBeTruthy();
    expect((screen.getByRole("combobox", { name: "Conectores que participaram com você" }) as HTMLSelectElement).disabled).toBe(true);
  });

  it("mostra estado de carregamento, erro com repetição e lista vazia", () => {
    mocks.query.data = undefined;
    mocks.query.isPending = true;
    const { rerender } = render(<ResponsaveisInterativos inicial={{ forma_realizacao: "dupla" }} />);
    expect(screen.getByRole("status").textContent).toBe("Carregando Conectores…");
    expect((screen.getByRole("combobox", { name: "Conectores que participaram com você" }) as HTMLSelectElement).disabled).toBe(true);

    mocks.query.isPending = false;
    mocks.query.isError = true;
    rerender(<ResponsaveisInterativos inicial={{ forma_realizacao: "dupla" }} />);
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(mocks.query.refetch).toHaveBeenCalledOnce();

    mocks.query.isError = false;
    mocks.query.data = directory.filter(({ id }) => id === "conector-a" || id === "autorizacao");
    rerender(<ResponsaveisInterativos inicial={{ forma_realizacao: "dupla" }} />);
    expect(screen.getByRole("status").textContent).toBe("Nenhum Conector disponível.");
  });
});
