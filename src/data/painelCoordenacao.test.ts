import { describe, expect, it } from "vitest";
import { consolidarPainelCoordenacao } from "@/data/painelCoordenacao";

describe("consolidação do painel da Coordenação", () => {
  const base = {
    nucleos: [{ id: "n1", nome: "Núcleo Um" }],
    conectores: [
      { id: "c1", nome: "Conector Um", nucleoId: "n1", ativo: true },
      { id: "teste", nome: "Conta de teste", nucleoId: null, ativo: true },
    ],
    atividades: [
      { id: "a1", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", titulo: "Atividade em dupla", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
      { id: "a1", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", titulo: "Atividade em dupla", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
      { id: "a2", conector_id: "teste", conector_participante_id: null, nucleo_id: null, titulo: "Teste", status: "aprovada", created_at: "2026-12-05T12:00:00Z", is_test: true },
    ],
    ambientes: [{ id: "e1", conector_id: "c1", nucleo_id: "n1", nome: "Ambiente", status: "em_validacao", created_at: "2026-12-06T12:00:00Z" }],
    suportes: [],
    ouvir: [],
    pontuacoes: [{ user_id: "c1", nucleo_id: "n1", pontos: 50, created_at: "2026-12-07T12:00:00Z" }, { user_id: "teste", nucleo_id: "n1", pontos: 99, created_at: "2026-12-07T12:00:00Z" }],
    idsTeste: new Set(["teste"]),
    idsDemonstrativos: new Set<string>(),
    agora: new Date("2026-12-14T12:00:00Z"),
  };

  it("exclui o escopo de teste e conta atividade em dupla uma vez no território", () => {
    const resultado = consolidarPainelCoordenacao(base);
    expect(resultado.registros).toBe(2);
    expect(resultado.porNucleo[0]?.registros).toBe(2);
    expect(resultado.porNucleo[0]?.pontuacaoOficial).toBe(50);
    expect(resultado.porConector[0]?.registrosRealizados).toBe(2);
    expect(resultado.porConector[0]?.participacoesEmDupla).toBe(1);
    expect(resultado.pontuacaoOficial).toBe(50);
    expect(resultado.registrosRecentes.some((r) => r.conectorId === "teste")).toBe(false);
  });

  it("mantém totais separados por tipo e status sem inventar registros", () => {
    const resultado = consolidarPainelCoordenacao(base);
    expect(resultado.atividades).toBe(1);
    expect(resultado.ambientes).toBe(1);
    expect(resultado.aguardandoAnalise).toBe(1);
    expect(resultado.aprovados).toBe(1);
  });
});
