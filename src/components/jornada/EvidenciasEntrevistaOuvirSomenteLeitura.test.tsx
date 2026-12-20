import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { EvidenciasEntrevistaOuvirSomenteLeitura } from "@/components/jornada/EvidenciasEntrevistaOuvirSomenteLeitura";

const mocks = vi.hoisted(() => ({ evidencias: [] as { id: string; caminho: string; fonte: string; url: string }[] }));

vi.mock("@/hooks/use-evidencias-entrevista-ouvir", () => ({
  useEvidenciasEntrevistaOuvir: () => ({ evidencias: mocks.evidencias, carregando: false, erro: false, recarregar: vi.fn(), fotos: {}, salvarVinculos: vi.fn() }),
}));

afterEach(() => { cleanup(); mocks.evidencias = []; });

describe("evidências OUVIR em modo somente leitura", () => {
  it("não exibe seção quando a lista autorizada está vazia", () => {
    render(<EvidenciasEntrevistaOuvirSomenteLeitura entrevistaId="entrevista" />);
    expect(screen.queryByRole("heading", { name: "Evidências fotográficas" })).toBeNull();
  });

  it("exibe miniatura e fonte sem controles de edição quando autorizada", () => {
    mocks.evidencias = [{ id: "foto-1", caminho: "autor/foto-1.jpg", fonte: "Instituição · URL", url: "https://signed.example/foto" }];
    render(<EvidenciasEntrevistaOuvirSomenteLeitura entrevistaId="entrevista" />);
    expect(screen.getByRole("heading", { name: "Evidências fotográficas" })).toBeTruthy();
    expect(screen.getByText("Fonte: Instituição · URL")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Evidência fotográfica 1" }).getAttribute("src")).toBe("https://signed.example/foto");
    expect(screen.queryByRole("button", { name: /Remover|Substituir/ })).toBeNull();
  });
});
