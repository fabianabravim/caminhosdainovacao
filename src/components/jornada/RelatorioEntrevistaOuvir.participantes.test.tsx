import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RelatorioEntrevistaOuvir } from "@/components/jornada/RelatorioEntrevistaOuvir";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/ouvir.functions", () => ({ obterUrlTermoConsentimentoOuvir: vi.fn() }));

afterEach(cleanup);

describe("relatório OUVIR: responsáveis", () => {
  it("imprime forma, nomes e Núcleos salvos no snapshot da entrevista", () => {
    const entrevista = {
      id: "entrevista-1",
      conector_id: "autor",
      nucleo_id: "serra",
      instrumento: "gestores_publicos",
      status: "aprovada",
      versao_atual: 1,
      criado_em: "2026-12-08T10:00:00Z",
      atualizado_em: "2026-12-08T10:00:00Z",
      resposta: {
        id: "resposta-1",
        entrevista_id: "entrevista-1",
        versao: 1,
        versao_instrumento: "1.0",
        identificacao: {
          entrevistado: "Entrevistada",
          municipio: "Serra",
          data_entrevista: "2026-12-08",
          forma_realizacao: "dupla",
          responsavel_1_id: "a",
          responsavel_1_nome: "Maria Silva",
          responsavel_1_nucleo: "Serra",
          responsavel_2_id: "b",
          responsavel_2_nome: "João Santos",
          responsavel_2_nucleo: "Vitória",
        },
        respostas: {},
        caderno_campo: "Notas de campo",
        status: "aprovada",
        enviado_em: "2026-12-08T10:00:00Z",
        criado_em: "2026-12-08T10:00:00Z",
      },
      historicoRespostas: [],
      avaliacoes: [],
    } as unknown as EntrevistaOuvir;

    render(<RelatorioEntrevistaOuvir entrevista={entrevista} />);
    expect(screen.getByText("Forma de realização")).toBeTruthy();
    expect(screen.getByText("Em dupla")).toBeTruthy();
    expect(screen.getByText("Maria Silva — Núcleo Serra")).toBeTruthy();
    expect(screen.getByText("João Santos — Núcleo Vitória")).toBeTruthy();
  });
});

