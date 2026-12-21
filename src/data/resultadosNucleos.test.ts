import { describe, expect, it } from "vitest";
import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId } from "@/data/mapeamentoOportunidadesLacunas";
import { missaoSuporteId } from "@/data/mapeamentoSuporte";
import { missoesExibidasConector } from "@/data/missoes.apresentacao";
import { movimentoPorMissao, nomeMovimento, ordemMovimentos } from "@/data/movimentos";
import { nucleos } from "@/data/nucleos";
import {
  INSTRUMENTOS_RESULTADO_OUVIR,
  MISSAO_POR_TIPO_RESULTADO,
  MOVIMENTO_POR_TIPO_RESULTADO,
  ROTULOS_RESULTADO_NUCLEO,
  consolidarResultadosNucleos,
  gruposResultadosNucleo,
} from "@/data/resultadosNucleos";

const doNucleo = (lista: ReturnType<typeof consolidarResultadosNucleos>, id: string) => lista.find((r) => r.nucleoId === id)!;

describe("consolidarResultadosNucleos", () => {
  it("agrega totais por tipo, escutas por instrumento, total do Ouvir e total geral", () => {
    const lista = consolidarResultadosNucleos([
      { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "gestores_publicos", total: 2 },
      { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "inovadores", total: 1 },
      { nucleo_id: "cariacica", tipo: "ambientes", instrumento: null, total: 4 },
      { nucleo_id: "cariacica", tipo: "suporte", instrumento: null, total: 1 },
      { nucleo_id: "cariacica", tipo: "oportunidades", instrumento: null, total: 3 },
      { nucleo_id: "cariacica", tipo: "lacunas", instrumento: null, total: 0 },
      { nucleo_id: "cariacica", tipo: "articulacoes", instrumento: null, total: "5" },
    ]);
    const cariacica = doNucleo(lista, "cariacica");
    expect(cariacica.escutasPorInstrumento).toEqual({ gestores_publicos: 2, setor_produtivo: 0, instituicoes_pesquisa_inovacao: 0, inovadores: 1 });
    expect(cariacica.totalOuvir).toBe(3);
    expect(cariacica.totais).toEqual({ ouvir: 3, ambientes: 4, suporte: 1, oportunidades: 3, lacunas: 0, articulacoes: 5 });
    expect(cariacica.totalAprovados).toBe(16);
    expect(gruposResultadosNucleo(cariacica).map(({ titulo, total }) => [titulo, total])).toEqual([
      ["R — Reconhecer", 5],
      ["O — Ouvir", 3],
      ["T — Traduzir", 3],
      ["A — Articular", 5],
    ]);
  });

  it("completa com zeros os 14 Núcleos do catálogo ausentes da resposta", () => {
    const lista = consolidarResultadosNucleos([]);
    expect(lista).toHaveLength(14);
    expect(lista.map((r) => r.nucleoId).sort()).toEqual(nucleos.map((n) => n.id).sort());
    for (const resultado of lista) {
      expect(resultado.totalAprovados).toBe(0);
      expect(Object.values(resultado.totais).every((v) => v === 0)).toBe(true);
      expect(Object.values(resultado.escutasPorInstrumento).every((v) => v === 0)).toBe(true);
    }
  });

  it("ignora Núcleos fora do catálogo, tipos e instrumentos desconhecidos e totais inválidos, sem lançar", () => {
    const entrada = [
      { nucleo_id: "nucleo-inexistente", tipo: "ambientes", instrumento: null, total: 9 },
      { nucleo_id: "serra", tipo: "atores", instrumento: null, total: 9 },
      { nucleo_id: "serra", tipo: "ouvir", instrumento: "comunidade", total: 9 },
      { nucleo_id: "serra", tipo: "ouvir", instrumento: null, total: 9 },
      { nucleo_id: "serra", tipo: "ambientes", instrumento: "gestores_publicos", total: 9 },
      { nucleo_id: "serra", tipo: "suporte", instrumento: null, total: -1 },
      { nucleo_id: "serra", tipo: "suporte", instrumento: null, total: 1.5 },
      { nucleo_id: "serra", tipo: "suporte", instrumento: null, total: "abc" },
      { nucleo_id: "serra", tipo: "suporte", instrumento: null, total: null },
      { nucleo_id: "serra", tipo: "lacunas", instrumento: null, total: Number.NaN },
      null,
      "linha",
      { tipo: "ambientes", total: 3 },
      { nucleo_id: "serra", tipo: "lacunas", instrumento: null, total: 2 },
    ];
    let lista: ReturnType<typeof consolidarResultadosNucleos> = [];
    expect(() => { lista = consolidarResultadosNucleos(entrada); }).not.toThrow();
    expect(lista).toHaveLength(14);
    const serra = doNucleo(lista, "serra");
    expect(serra.totais).toEqual({ ouvir: 0, ambientes: 0, suporte: 0, oportunidades: 0, lacunas: 2, articulacoes: 0 });
    expect(serra.totalAprovados).toBe(2);
  });

  it.each([null, undefined, {}, "texto", 42])("trata resposta não-lista (%s) como zeros", (entrada) => {
    const lista = consolidarResultadosNucleos(entrada);
    expect(lista).toHaveLength(14);
    expect(lista.every((r) => r.totalAprovados === 0)).toBe(true);
  });

  it("ordena alfabeticamente pelo nome do catálogo local, nunca pelos totais", () => {
    const lista = consolidarResultadosNucleos([
      { nucleo_id: "noroeste", tipo: "ambientes", instrumento: null, total: 99 },
      { nucleo_id: "vitoria", tipo: "ambientes", instrumento: null, total: 50 },
    ]);
    const nomes = lista.map((r) => r.nome);
    expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, "pt-BR")));
    expect(nomes[0]).toBe("Caparaó");
    expect(nomes.at(-1)).toBe("Vitória");
  });

  it("usa sempre os nomes do catálogo local, mesmo que o banco envie outro nome", () => {
    const lista = consolidarResultadosNucleos([
      { nucleo_id: "serra", nome: "Serra", tipo: "ambientes", instrumento: null, total: 1 },
      { nucleo_id: "viana-fundao-guarapari", nome: "Viana, Fundão e Guarapari", tipo: "ambientes", instrumento: null, total: 1 },
    ]);
    expect(doNucleo(lista, "serra").nome).toBe("Serra e Fundão");
    expect(doNucleo(lista, "viana-fundao-guarapari").nome).toBe("Guarapari e Viana");
  });

  it("expõe rótulos em português e os nomes dos instrumentos da interface", () => {
    expect(Object.values(ROTULOS_RESULTADO_NUCLEO)).toEqual([
      "Escutas realizadas (Ouvir)",
      "Ambientes de inovação",
      "Mapeamento de suporte",
      "Oportunidades",
      "Lacunas",
      "Articulações realizadas",
    ]);
    expect(INSTRUMENTOS_RESULTADO_OUVIR.map((i) => i.rotulo)).toEqual([
      "Gestores Públicos",
      "Setor Produtivo",
      "Instituições de Pesquisa e Inovação",
      "Inovadores",
    ]);
  });
});

describe("resultados por letra da ROTA", () => {
  it("o mapa tipo → missão usa as constantes das missões e do catálogo da Jornada", () => {
    expect(MISSAO_POR_TIPO_RESULTADO).toEqual({
      ouvir: missoesExibidasConector.find((m) => m.fonte === "ouvir")!.missaoId,
      ambientes: missoesExibidasConector.find((m) => m.fonte === "ambientes")!.missaoId,
      suporte: missaoSuporteId,
      oportunidades: missaoMapeamentoOportunidadesId,
      lacunas: missaoMapeamentoLacunasId,
      articulacoes: missaoArticulacoesRealizadasId,
    });
    for (const [tipo, missaoId] of Object.entries(MISSAO_POR_TIPO_RESULTADO)) {
      expect(MOVIMENTO_POR_TIPO_RESULTADO[tipo as keyof typeof MOVIMENTO_POR_TIPO_RESULTADO]).toBe(movimentoPorMissao[missaoId!]);
    }
  });

  it("classifica os tipos pela tabela oficial de movimentos, sem sobras", () => {
    expect(MOVIMENTO_POR_TIPO_RESULTADO).toEqual({
      ambientes: "reconhecer",
      suporte: "reconhecer",
      ouvir: "ouvir",
      oportunidades: "traduzir",
      lacunas: "traduzir",
      articulacoes: "articular",
    });
    const grupos = gruposResultadosNucleo(consolidarResultadosNucleos([])[0]!);
    expect(grupos.map((g) => g.id)).toEqual(ordemMovimentos);
    expect(grupos.find((g) => g.id === "outros")).toBeUndefined();
  });

  it("usa a ordem e os nomes oficiais (letra — nome), com tipos e totais da letra e zeros como 0", () => {
    const [caparao] = consolidarResultadosNucleos([
      { nucleo_id: "caparao", tipo: "ouvir", instrumento: "inovadores", total: 2 },
      { nucleo_id: "caparao", tipo: "suporte", instrumento: null, total: 1 },
    ]);
    const grupos = gruposResultadosNucleo(caparao!);
    expect(grupos.map((g) => g.titulo)).toEqual(ordemMovimentos.map((m) => `${nomeMovimento[m].charAt(0)} — ${nomeMovimento[m]}`));
    expect(grupos[0]).toMatchObject({ letra: "R", nome: "Reconhecer", total: 1, tipos: [{ tipo: "ambientes", total: 0 }, { tipo: "suporte", total: 1 }] });
    expect(grupos[1]).toMatchObject({ letra: "O", nome: "Ouvir", total: 2, tipos: [{ tipo: "ouvir", total: 2 }] });
    expect(grupos[2]).toMatchObject({ total: 0, tipos: [{ tipo: "oportunidades", total: 0 }, { tipo: "lacunas", total: 0 }] });
    expect(grupos[3]).toMatchObject({ total: 0, tipos: [{ tipo: "articulacoes", total: 0 }] });
    expect(grupos.reduce((soma, g) => soma + (g.total ?? 0), 0)).toBe(caparao!.totalAprovados);
  });

  it("tipo sem letra no mapa vai a Outros registros, e letra sem tipos fica em definição (sem número)", () => {
    const [caparao] = consolidarResultadosNucleos([
      { nucleo_id: "caparao", tipo: "articulacoes", instrumento: null, total: 4 },
    ]);
    const grupos = gruposResultadosNucleo(caparao!, { ...MOVIMENTO_POR_TIPO_RESULTADO, articulacoes: null });
    expect(grupos.map((g) => g.id)).toEqual([...ordemMovimentos, "outros"]);
    expect(grupos.at(-1)).toMatchObject({ titulo: "Outros registros", letra: null, total: 4, tipos: [{ tipo: "articulacoes", total: 4 }] });
    expect(grupos.find((g) => g.id === "articular")).toMatchObject({ total: null, tipos: [] });
  });
});
