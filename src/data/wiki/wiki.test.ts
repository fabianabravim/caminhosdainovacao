import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CONCEITOS_INOVACAO, DEFINICAO_INOVACAO, LEGENDA_INOVACAO } from "@/components/home-institutional/conceitosInovacao";
import { dimensoes } from "@/components/home-institutional/dimensoes";
import { GLOSSARIO_HOME } from "@/components/home-institutional/glossarioHome";
import {
  FONTE_RADAR_PI,
  INDICACOES_GEOGRAFICAS_ES,
  TEXTO_INDICACOES_GEOGRAFICAS,
  resumoIndicacoesGeograficas,
} from "@/components/home-institutional/radarPI";
import {
  artigosVizinhos,
  buscarNaWiki,
  formatarDataWiki,
  listarArtigos,
  listarSecoes,
  normalizarTextoWiki,
  obterArtigo,
  obterSecao,
  textosDoBloco,
  type ArtigoWiki,
} from ".";

const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf8");
const artigo = (secao: string, id: string) => obterArtigo(secao, id)!;
const todosOsArtigos = () => listarSecoes().flatMap((s) => listarArtigos(s.id));

describe("Wiki da Inovação: seções e utilitários", () => {
  it("lista as quatro seções na ordem pedida; só 'Conhecimento colaborativo' é em breve e sem artigos", () => {
    expect(listarSecoes().map((s) => [s.id, s.titulo, Boolean(s.emBreve)])).toEqual([
      ["conceitos-de-inovacao", "Conceitos de inovação", false],
      ["metodologia-rota", "Metodologia ROTA", false],
      ["materiais-de-referencia", "Materiais de referência", false],
      ["conhecimento-colaborativo", "Conhecimento colaborativo", true],
    ]);
    expect(listarArtigos("conhecimento-colaborativo")).toEqual([]);
    expect(obterSecao("conhecimento-colaborativo")!.avisoEmBreve).toMatch(/contribuições dos Conectores/);
    for (const s of listarSecoes().filter((x) => !x.emBreve)) expect(listarArtigos(s.id).length).toBeGreaterThan(0);
  });

  it("obterSecao/obterArtigo validam parâmetros e não confundem seções", () => {
    for (const invalido of [undefined, "", "Conceitos-de-inovacao", "../admin", "conceitos de inovacao", "x"]) {
      expect(obterSecao(invalido)).toBeUndefined();
    }
    expect(obterArtigo("metodologia-rota", "o-que-e-inovacao")).toBeUndefined();
    expect(obterArtigo("inexistente", "o-que-e-inovacao")).toBeUndefined();
    expect(obterArtigo("conceitos-de-inovacao", "O-QUE-E-INOVACAO")).toBeUndefined();
    expect(obterArtigo("conceitos-de-inovacao", "o-que-e-inovacao")?.titulo).toBe("O que é inovação?");
  });

  it("anterior/próximo seguem a ordem da seção", () => {
    const [primeiro, segundo] = listarArtigos("metodologia-rota");
    expect(primeiro!.id).toBe("quatro-movimentos-do-conector");
    expect(segundo!.id).toBe("nucleo-territorial-e-conector");
    expect(artigosVizinhos(primeiro!)).toEqual({ anterior: undefined, proximo: segundo });
    expect(artigosVizinhos(segundo!)).toEqual({ anterior: primeiro, proximo: undefined });
    const unico = artigo("conceitos-de-inovacao", "o-que-e-inovacao");
    expect(artigosVizinhos(unico)).toEqual({ anterior: undefined, proximo: undefined });
  });

  it("busca ignora acentos e maiúsculas, procura em título, resumo e blocos, e devolve seção e trecho", () => {
    expect(normalizarTextoWiki("Inovação ÉTICA")).toBe("inovacao etica");
    expect(buscarNaWiki("")).toEqual([]);
    expect(buscarNaWiki("   ")).toEqual([]);
    const porTitulo = buscarNaWiki("o que e INOVACAO");
    expect(porTitulo.map((r) => r.artigo.id)).toContain("o-que-e-inovacao");
    const porBloco = buscarNaWiki("socol");
    expect(porBloco).toHaveLength(1);
    expect(porBloco[0]!.secao.titulo).toBe("Materiais de referência");
    expect(porBloco[0]!.trecho).toContain("Socol");
    const porMovimento = buscarNaWiki("percepcoes");
    expect(porMovimento.map((r) => r.artigo.id)).toContain("quatro-movimentos-do-conector");
    expect(porMovimento[0]!.trecho.toLowerCase()).toContain("percepções");
    expect(buscarNaWiki("termo-que-nao-existe-na-wiki")).toEqual([]);
  });

  it("todos os artigos têm 'Última atualização: 21/12/2026'", () => {
    const artigos = todosOsArtigos();
    expect(artigos).toHaveLength(4);
    for (const a of artigos) {
      expect(a.atualizadoEm).toBe("2026-12-21");
      expect(formatarDataWiki(a.atualizadoEm)).toBe("21/12/2026");
    }
  });
});

describe("Wiki da Inovação: artigos usam exatamente os textos já existentes", () => {
  const textos = (a: ArtigoWiki) => a.blocos.flatMap(textosDoBloco);

  it("'O que é inovação?' = definição, legenda e os cinco itens da home", () => {
    const a = artigo("conceitos-de-inovacao", "o-que-e-inovacao");
    expect(a.blocos[0]).toEqual({ tipo: "paragrafo", texto: DEFINICAO_INOVACAO });
    const lista = a.blocos.find((b) => b.tipo === "lista");
    expect(lista).toEqual({ tipo: "lista", itens: CONCEITOS_INOVACAO.map(({ titulo, texto }) => ({ termo: titulo, texto })) });
    expect(CONCEITOS_INOVACAO.map((c) => c.titulo)).toEqual(["Novas soluções", "Melhores processos", "Conexões", "Território", "Impacto"]);
    expect(DEFINICAO_INOVACAO.startsWith(a.resumo)).toBe(true);
    expect(obterSecao("conceitos-de-inovacao")!.resumo).toBe(LEGENDA_INOVACAO);
    // A home usa as mesmas constantes.
    const home = ler("src/components/home-institutional/HomeSections.tsx");
    expect(home).toContain("{DEFINICAO_INOVACAO}");
    expect(home).toContain("CONCEITOS_INOVACAO.map");
  });

  it("'Os quatro movimentos do Conector' = textos de #jornada (dimensoes.ts) e de /rota-da-inovacao", () => {
    const a = artigo("metodologia-rota", "quatro-movimentos-do-conector");
    const guia = ler("src/routes/rota-da-inovacao.tsx");
    expect(a.blocos.slice(1)).toEqual(
      dimensoes.flatMap((d) => [
        { tipo: "subtitulo", texto: d.nome },
        { tipo: "paragrafo", texto: d.descricao },
      ]),
    );
    expect(dimensoes.map((d) => d.nome)).toEqual(["Reconhecer", "Ouvir", "Traduzir", "Articular"]);
    for (const d of dimensoes) expect(guia).toContain(`text: "${d.descricao}"`);
    expect(guia).toContain(`"${(a.blocos[0] as { texto: string }).texto}"`);
    expect(guia).toContain(`"${a.resumo}"`);
    expect(guia).toContain(`"${obterSecao("metodologia-rota")!.resumo}"`);
  });

  it("'Núcleo Territorial e Conector' = as duas definições do bloco 'Para começar'", () => {
    const a = artigo("metodologia-rota", "nucleo-territorial-e-conector");
    expect(a.blocos).toEqual(
      GLOSSARIO_HOME.flatMap((g) => [
        { tipo: "subtitulo", texto: g.termo },
        { tipo: "paragrafo", texto: g.definicao },
      ]),
    );
    expect(GLOSSARIO_HOME[0]!.definicao.startsWith(a.resumo)).toBe(true);
  });

  it("Radar do INPI: fonte, texto e as 11 IGs de radarPI.ts, sem link (não há url configurada) e sem números novos", () => {
    const a = artigo("materiais-de-referencia", "radar-tecnologico-inpi-2026");
    expect(a.titulo).toBe("Radar Tecnológico do INPI: propriedade industrial no Espírito Santo (julho de 2026)");
    expect(FONTE_RADAR_PI.url ?? "").toBe("");
    expect(a.blocos[0]).toEqual({ tipo: "link", rotulo: "Fonte", texto: FONTE_RADAR_PI.texto });
    expect(textos(a)).toContain(TEXTO_INDICACOES_GEOGRAFICAS);
    expect(textos(a)).toContain(resumoIndicacoesGeograficas().texto);
    const lista = a.blocos.find((b) => b.tipo === "lista");
    expect(lista && lista.tipo === "lista" ? lista.itens.map((i) => i.termo) : []).toEqual(INDICACOES_GEOGRAFICAS_ES.map((ig) => ig.nome));
    expect(lista && lista.tipo === "lista" ? lista.itens : []).toHaveLength(11);
    // Todo número do artigo já existe em radarPI.ts.
    const fonteDados = ler("src/components/home-institutional/radarPI.ts");
    const numeros = new Set([a.titulo, a.resumo, ...textos(a)].join(" ").match(/\d+/g));
    const permitidos = new Set([...fonteDados.matchAll(/\d+/g)].map((m) => m[0]));
    const { total, procedencia, origem, alimentos } = resumoIndicacoesGeograficas();
    for (const n of [total, procedencia, origem, alimentos]) permitidos.add(String(n));
    for (const n of numeros) expect(permitidos.has(n), n).toBe(true);
  });

  it("textos de seção vêm de páginas existentes", () => {
    const guia = ler("src/routes/rota-da-inovacao.tsx").replace(/\s+/g, " ");
    expect(guia).toContain(obterSecao("conhecimento-colaborativo")!.resumo);
    const radar = ler("src/components/home-institutional/radarPI.ts");
    expect(radar).toContain(`"${obterSecao("materiais-de-referencia")!.resumo}"`);
  });
});
