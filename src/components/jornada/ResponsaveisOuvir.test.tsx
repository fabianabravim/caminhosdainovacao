import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { ResponsaveisOuvir } from "@/components/jornada/ResponsaveisOuvir";
import type { IdentificacaoOuvir } from "@/data/participantesOuvir";

const directory = [
  { id: "conector-a", nome: "Maria Silva", nucleo: "Serra" },
  { id: "conector-b", nome: "João Santos", nucleo: "Vitória" },
  { id: "conector-c", nome: "Ana Oliveira", nucleo: "Linhares" },
];

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: directory, isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/ouvir.functions", () => ({ listarResponsaveisEntrevistaOuvir: vi.fn() }));

afterEach(cleanup);

function montar(identificacao: IdentificacaoOuvir, onChange = vi.fn()) {
  return render(
    <ResponsaveisOuvir identificacao={identificacao} aoAlterar={onChange} userId="conector-a" />,
  );
}

function ResponsaveisInterativos({ inicial }: { inicial: IdentificacaoOuvir }) {
  const [identificacao, setIdentificacao] = useState(inicial);
  return <ResponsaveisOuvir identificacao={identificacao} aoAlterar={(campo, valor) => setIdentificacao((atual) => ({ ...atual, [campo]: valor }))} userId="conector-a" />;
}

describe("ResponsaveisOuvir", () => {
  it("mantém Individual e identifica o responsável autenticado", () => {
    montar({ forma_realizacao: "individual" });
    expect(screen.getByText("Maria Silva — Núcleo Serra")).toBeTruthy();
    expect(screen.queryByLabelText("Conector responsável 1")).toBeNull();
  });

  it("exibe dois seletores dinâmicos e impede a mesma pessoa nas duas posições", () => {
    render(<ResponsaveisInterativos inicial={{ forma_realizacao: "individual" }} />);
    fireEvent.change(screen.getByLabelText(/Forma de realização/), { target: { value: "dupla" } });
    expect(screen.getByLabelText(/Conector responsável 1/)).toBeTruthy();
    expect(screen.getByLabelText(/Conector responsável 2/)).toBeTruthy();

    const primeiro = screen.getByLabelText(/Conector responsável 1/) as HTMLSelectElement;
    const segundo = screen.getByLabelText(/Conector responsável 2/) as HTMLSelectElement;
    fireEvent.change(primeiro, { target: { value: "conector-a" } });
    expect(within(segundo).queryByRole("option", { name: "Maria Silva — Núcleo Serra" })).toBeNull();
    fireEvent.change(segundo, { target: { value: "conector-b" } });
    expect(segundo.value).toBe("conector-b");
    expect(Array.from(segundo.options).some((option) => option.value === "conector-c" && option.textContent?.includes("Núcleo Linhares"))).toBe(true);
  });

  it("recupera as seleções e snapshots de um rascunho ao reabrir", () => {
    montar({
      forma_realizacao: "dupla",
      responsavel_1_id: "conector-a",
      responsavel_1_nome: "Maria Silva",
      responsavel_1_nucleo: "Serra",
      responsavel_2_id: "conector-b",
      responsavel_2_nome: "João Santos",
      responsavel_2_nucleo: "Vitória",
    });
    expect((screen.getByLabelText(/Conector responsável 1/) as HTMLSelectElement).value).toBe("conector-a");
    expect((screen.getByLabelText(/Conector responsável 2/) as HTMLSelectElement).value).toBe("conector-b");
  });
});

