import { describe, expect, it } from "vitest";
import { consolidarPainelCoordenacao } from "@/data/painelCoordenacao";
import { rankingConectores, rankingNucleos } from "@/data/rankingCoordenacao";

const dados = consolidarPainelCoordenacao({
  nucleos: [{ id: "n1", nome: "Núcleo Beta" }, { id: "n2", nome: "Núcleo Alfa" }, { id: "n3", nome: "Núcleo Zeta" }],
  conectores: [
    { id: "c1", nome: "Bia", nucleoId: "n1", ativo: true },
    { id: "c2", nome: "Ana", nucleoId: "n2", ativo: true },
    { id: "c3", nome: "Caio", nucleoId: "n2", ativo: true },
    { id: "zero", nome: "Zoe", nucleoId: "n3", ativo: true },
    { id: "teste", nome: "Conector Teste", nucleoId: null, ativo: true },
    { id: "demo", nome: "Demonstrativo", nucleoId: "n1", ativo: true },
    { id: "inativo", nome: "Inativo", nucleoId: "n1", ativo: false },
  ],
  atividades: [
    { id: "a1", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "tra-articulacoes-realizadas", titulo: "Articulação", status: "aprovada", created_at: "2026-12-10" },
    { id: "a2", conector_id: "c2", conector_participante_id: null, nucleo_id: "n2", missao_id: "tra-articulacoes-realizadas", titulo: "Articulação", status: "aprovada", created_at: "2026-12-10" },
    { id: "a4", conector_id: "c3", conector_participante_id: null, nucleo_id: "n2", missao_id: "tra-articulacoes-realizadas", titulo: "Articulação", status: "aprovada", created_at: "2026-12-10" },
    { id: "a5", conector_id: "c3", conector_participante_id: null, nucleo_id: "n2", missao_id: "des-mapeamento-lacunas", titulo: "Lacuna", status: "aprovada", created_at: "2026-12-10" },
    { id: "a3", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "des-mapeamento-lacunas", titulo: "Lacuna", status: "em_validacao", created_at: "2026-12-10" },
    { id: "teste-a", conector_id: "teste", conector_participante_id: null, nucleo_id: null, missao_id: "tra-articulacoes-realizadas", titulo: "Teste", status: "aprovada", created_at: "2026-12-10" },
    { id: "demo-a", conector_id: "demo", conector_participante_id: null, nucleo_id: "n1", missao_id: "tra-articulacoes-realizadas", titulo: "Demo", status: "aprovada", created_at: "2026-12-10", demonstrativo: true },
  ],
  ambientes: [], suportes: [], ouvir: [], idsTeste: new Set(["teste"]), idsDemonstrativos: new Set(["demo"]),
});

describe("ranking da Coordenação", () => {
  it("usa XP da Jornada, ordena por pontos e desempata por aprovados e nome", () => {
    const linhas = rankingConectores(dados);
    expect(linhas.map(({ nome }) => nome)).toEqual(["Caio", "Ana", "Bia", "Zoe"]);
    const bia = linhas.find(({ nome }) => nome === "Bia")!;
    expect(bia.pontos).toBe(50);
    expect(bia.aprovados).toBe(1);
    expect(dados.progressoPorConector.find(({ id }) => id === "c1")?.pontuacao).toBe(bia.pontos);
    expect(linhas.some(({ id }) => ["teste", "demo", "inativo"].includes(id))).toBe(false);
  });

  it("filtra usando a tabela de movimentos e mantém Núcleos sem pontos", () => {
    expect(rankingConectores(dados, "articular").map(({ nome }) => nome)).toEqual(["Ana", "Bia", "Caio", "Zoe"]);
    expect(rankingConectores(dados, "traduzir").find(({ nome }) => nome === "Bia")).toMatchObject({ pontos: 0, emValidacao: 1 });
    const nucleos = rankingNucleos(dados);
    expect(nucleos.map(({ nome }) => nome)).toEqual(["Núcleo Alfa", "Núcleo Beta", "Núcleo Zeta"]);
    expect(nucleos.at(-1)?.pontos).toBe(0);
    expect(nucleos.every(({ pontos }) => pontos >= 0)).toBe(true);
  });
});
