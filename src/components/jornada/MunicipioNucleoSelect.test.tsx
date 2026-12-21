import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MunicipioNucleoSelect } from "@/components/jornada/MunicipioNucleoSelect";
import { FormularioGestoresPublicos } from "@/components/jornada/FormularioGestoresPublicos";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

const mocks = vi.hoisted(() => ({ salvar: vi.fn(), salvarVinculos: vi.fn() }));

vi.mock("@/lib/ouvir.functions", () => ({ salvarRascunhoOuvir: mocks.salvar, enviarEntrevistaOuvir: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { storage: { from: () => ({ upload: vi.fn() }) } } }));
vi.mock("@/components/jornada/ResponsaveisOuvir", () => ({ ResponsaveisOuvir: () => null }));
vi.mock("@/hooks/use-evidencias-entrevista-ouvir", () => ({
  useEvidenciasEntrevistaOuvir: () => ({
    evidencias: [], carregando: false, erro: false, recarregar: vi.fn(), salvarVinculos: mocks.salvarVinculos,
    fotos: { fotos: [], progresso: null, erro: undefined, alterar: vi.fn(), enviar: vi.fn().mockResolvedValue([]) },
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function opcoes() {
  return Array.from((screen.getByRole("combobox") as HTMLSelectElement).options).slice(1).map(({ value }) => value);
}

describe("seletor de município do Núcleo", () => {
  it("mostra Serra e Fundão para o Núcleo Serra e Fundão", () => {
    render(<MunicipioNucleoSelect id="m" nucleoId="serra" value="" onChange={vi.fn()} />);
    expect(opcoes()).toEqual(["Fundão", "Serra"]);
  });

  it("mostra Guarapari e Viana, sem Fundão, para o Núcleo Guarapari e Viana", () => {
    render(<MunicipioNucleoSelect id="m" nucleoId="viana-fundao-guarapari" value="" onChange={vi.fn()} />);
    expect(opcoes()).toEqual(["Guarapari", "Viana"]);
  });

  it("preserva e sinaliza um município legado fora da lista sem apagá-lo", () => {
    const aoAlterar = vi.fn();
    render(<MunicipioNucleoSelect id="m" nucleoId="viana-fundao-guarapari" value="Fundão" onChange={aoAlterar} />);
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("");
    expect(screen.getByRole("status").textContent).toContain("O município “Fundão” consta no registro anterior");
    expect(aoAlterar).not.toHaveBeenCalled();
  });
});

describe("reabertura de rascunho do Ouvir com município legado", () => {
  it("reabre sem quebrar e reenvia o município gravado ao salvar o rascunho", async () => {
    const id = "00000000-0000-4000-8000-000000000321";
    const entrevista = {
      id, conector_id: "autor", nucleo_id: "viana-fundao-guarapari", instrumento: "gestores_publicos", status: "rascunho",
      versao_atual: 1, criado_em: "2026-12-01T12:00:00Z", atualizado_em: "2026-12-01T12:00:00Z",
      resposta: {
        id: "00000000-0000-4000-8000-000000000322", entrevista_id: id, versao: 1, versao_instrumento: "1.0",
        identificacao: { municipio: "Fundão", forma_realizacao: "individual", entrevistado: "Pessoa" },
        respostas: {}, caderno_campo: "", status: "rascunho", enviado_em: null, criado_em: "2026-12-01T12:00:00Z",
      },
      historicoRespostas: [], avaliacoes: [],
    } as EntrevistaOuvir;
    mocks.salvar.mockResolvedValue({ entrevista_id: id, versao: 2 });
    render(<FormularioGestoresPublicos nucleoId="viana-fundao-guarapari" userId="autor" entrevista={entrevista} onCancel={vi.fn()} onComplete={vi.fn()} />);

    expect(screen.getByText(/O município “Fundão” consta no registro anterior/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledOnce());
    expect(mocks.salvar.mock.calls[0]?.[0].data.identificacao.municipio).toBe("Fundão");
  });
});
