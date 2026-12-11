import { describe, expect, it } from "vitest";
import { missoesTerritorio, missaoTerritorialMap } from "@/data/missoes.config";
import { movimentoDaMissao } from "@/data/movimentos";
import { calcularMissoes, somarPontuacao } from "@/data/pontuacao";
import {
  atoresLiderancaLacuna, atoresOportunidade, apoiosOportunidade, areasOportunidade,
  atividadesOportunidade, dimensoesLacuna, estagiosOportunidade, grausNovidadeOportunidade,
  impactosNegativosLacuna, impactosOportunidade, missaoMapeamentoLacunasId,
  missaoMapeamentoOportunidadesId, necessidadesOportunidade, parceriasOportunidade,
  recortesTerritoriaisLacuna, setoresLacuna, tiposInovacaoOportunidade,
  validarRespostasMapeamento, contextoLacunas,
} from "@/data/mapeamentoOportunidadesLacunas";

describe("missões oficiais de Mapeamento de Oportunidades e Lacunas", () => {
  it("publica os títulos, pontuação e movimento corretos como missões independentes", () => {
    expect(missaoTerritorialMap[missaoMapeamentoOportunidadesId]).toMatchObject({ titulo: "Mapeamento de Oportunidades", pontuacao: 50, pontuacaoPorRegistro: true, ativo: true });
    expect(missaoTerritorialMap[missaoMapeamentoLacunasId]).toMatchObject({ titulo: "Mapeamento de Lacunas", pontuacao: 40, pontuacaoPorRegistro: true, ativo: true });
    expect(movimentoDaMissao(missaoMapeamentoOportunidadesId)).toBe("traduzir");
    expect(movimentoDaMissao(missaoMapeamentoLacunasId)).toBe("traduzir");
  });

  it("mantém alternativas oficiais e valida respostas condicionais sem exigir campos opcionais", () => {
    expect(areasOportunidade).toContain("Economia Azul (maricultura, turismo náutico, portos)");
    expect(tiposInovacaoOportunidade).toHaveLength(6);
    expect(grausNovidadeOportunidade).toHaveLength(3);
    expect(estagiosOportunidade).toHaveLength(6);
    expect(atividadesOportunidade).toContain("Nenhuma atividade prática foi iniciada ainda");
    expect(atoresOportunidade.length).toBeGreaterThan(1);
    expect(parceriasOportunidade).toHaveLength(5);
    expect(apoiosOportunidade).toContain("Nenhuma instituição conhecida.");
    expect(necessidadesOportunidade).toHaveLength(7);
    expect(impactosOportunidade).toContain("Outro");
    expect(dimensoesLacuna).toHaveLength(7);
    expect(dimensoesLacuna[0]).toBe("Governança e Articulação: Falta de coordenação, fragmentação institucional, descontinuidade de políticas, baixa integração entre atores.");
    expect(dimensoesLacuna[5]).toContain("desconexão entre a pesquisa realizada e as necessidades produtivas locais");
    expect(recortesTerritoriaisLacuna).toHaveLength(4);
    expect(recortesTerritoriaisLacuna[3]).toBe("Específica de um município/região: (especifique)");
    expect(contextoLacunas.objetivo).toContain("priorizar as principais lacunas");
    expect(contextoLacunas.orientacao).toContain("Não há respostas certas ou erradas");
    expect(contextoLacunas.dicaDescricao).toContain("editais de subvenção econômica");
    expect(setoresLacuna).toContain("Economia Azul");
    expect(atoresLiderancaLacuna.length).toBeGreaterThan(1);
    expect(impactosNegativosLacuna).toHaveLength(7);
  });

  it("concede 50 e 40 pontos por registro aprovado, sem pontuar pendências", () => {
    const calculadas = calcularMissoes([
      { id: "opp-ok", missaoId: missaoMapeamentoOportunidadesId, statusValidacao: "aprovado" },
      { id: "opp-ok", missaoId: missaoMapeamentoOportunidadesId, statusValidacao: "aprovado" },
      { id: "gap-ok", missaoId: missaoMapeamentoLacunasId, statusValidacao: "aprovado" },
      { id: "opp-pendente", missaoId: missaoMapeamentoOportunidadesId, statusValidacao: "em_validacao" },
      { id: "gap-ajuste", missaoId: missaoMapeamentoLacunasId, statusValidacao: "ajustes_solicitados" },
    ]);
    expect(somarPontuacao(calculadas)).toBe(90);
    expect(calculadas.find(({ id }) => id === missaoMapeamentoOportunidadesId)?.registrosEmValidacao).toBe(1);
  });

  it("bloqueia respostas incompletas e exige especificação quando selecionado Outro", () => {
    expect(validarRespostasMapeamento("oportunidades", { informante: "nao" })).toContain("obrigatórios");
    expect(validarRespostasMapeamento("oportunidades", {
      informante: "sim", informante_nome: "Inovadora", informante_contato: "contato", area: "Outro (especifique)",
      municipio: "Vitória", descricao: "Demanda identificada", tipo: tiposInovacaoOportunidade[0], novidade: grausNovidadeOportunidade[0],
      estagio: estagiosOportunidade[0], atividades: [atividadesOportunidade[8]], atores: ["Outro (especifique)"], parceria: parceriasOportunidade[0],
      apoios: [apoiosOportunidade[9]], necessidade: necessidadesOportunidade[0], impactos: ["Outro"],
    })).toContain("outra área");
  });

  it("não altera a missão anterior de oportunidade/lacuna", () => {
    expect(missoesTerritorio.find(({ id }) => id === "des-oportunidade")).toMatchObject({ titulo: "Identificar oportunidade ou lacuna", pontuacao: 240, fonteProgresso: "oportunidades_identificadas" });
  });
});
