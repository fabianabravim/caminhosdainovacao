import { describe, expect, it } from "vitest";
import { contarPendenciasPainel, mensagemAmigavelCentral, resumirContagensCentral } from "@/data/centralAprovacoes";

describe("resumo da Central de aprovações", () => {
  it("mantém contagens carregadas quando uma fila falha e marca parcial", () => {
    expect(resumirContagensCentral([
      { data: undefined, error: true },
      { data: [{ id: 1 }, { id: 2 }], error: false },
      { data: [{ id: 3 }], error: false },
    ])).toEqual({ total: 3, parcial: true, disponiveis: 2, totalFontes: 3 });
  });

  it("não mostra zero antes de uma fila concluir o carregamento", () => {
    expect(resumirContagensCentral([{ data: undefined, error: false }]).total).toBeNull();
  });

  it("converte falhas técnicas em mensagens amigáveis sem revelar o erro", () => {
    expect(mensagemAmigavelCentral("AMBIENTES_INDISPONIVEIS:Uma coluna necessária não está disponível."))
      .toBe("Uma coluna necessária não está disponível.");
    expect(mensagemAmigavelCentral("PGRST204 private detail user@example.com"))
      .toBe("Não foi possível carregar esta fila agora. Tente novamente.");
  });

  it("calcula o contador do menu apenas para as filas de revisão disponíveis", () => {
    const registros = [
      { tipo: "ambiente", status: "em_validacao" },
      { tipo: "suporte", status: "pendente_validacao" },
      { tipo: "ouvir", status: "aprovada" },
      { tipo: "atividade", status: "em_validacao" },
    ];
    expect(contarPendenciasPainel(registros, { ambiente: true, suporte: false, ouvir: true, atividade: true }))
      .toEqual({ total: 2, parcial: true });
  });

  it("não apresenta zero enquanto nenhuma fonte do contador foi confirmada como disponível", () => {
    expect(contarPendenciasPainel([], {})).toEqual({ total: null, parcial: true });
  });
});
