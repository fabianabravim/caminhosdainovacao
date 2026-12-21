import { describe, expect, it } from "vitest";
import { nucleos as nucleosPaginaInicial } from "@/components/home-institutional/nucleos";
import { referenciaTerritorial } from "@/data/territorios.config";
import { municipiosES } from "@/lib/municipiosES";
import {
  municipioLegadoPreservadoOuvir,
  municipioPertenceAoNucleo,
  municipioValidoOuvir,
  municipiosDoNucleo,
  municipiosParaChips,
} from "@/data/municipiosNucleo";

describe("municípios dos Núcleos", () => {
  it("Serra e Fundão aceita Serra e Fundão", () => {
    expect(municipiosDoNucleo("serra")).toEqual(["Fundão", "Serra"]);
    expect(municipioPertenceAoNucleo("Serra", "serra")).toBe(true);
    expect(municipioPertenceAoNucleo("Fundão", "serra")).toBe(true);
    expect(municipioValidoOuvir("Fundão", "serra", "gestores_publicos")).toBe(true);
  });

  it("Guarapari e Viana aceita Guarapari e Viana e rejeita Fundão", () => {
    expect(municipiosDoNucleo("viana-fundao-guarapari")).toEqual(["Guarapari", "Viana"]);
    expect(municipioPertenceAoNucleo("Guarapari", "viana-fundao-guarapari")).toBe(true);
    expect(municipioPertenceAoNucleo("Viana", "viana-fundao-guarapari")).toBe(true);
    expect(municipioPertenceAoNucleo("Fundão", "viana-fundao-guarapari")).toBe(false);
    expect(municipioValidoOuvir("Fundão", "viana-fundao-guarapari", "setor_produtivo")).toBe(false);
  });

  it("Instituições de Pesquisa e a conta sem Núcleo continuam aceitando qualquer município do ES", () => {
    expect(municipioValidoOuvir("Fundão", "viana-fundao-guarapari", "instituicoes_pesquisa_inovacao")).toBe(true);
    expect(municipioValidoOuvir("Fundão", null, "inovadores")).toBe(true);
    expect(municipioValidoOuvir("Município inexistente", null, "inovadores")).toBe(false);
  });

  it("as listas dos 14 Núcleos coincidem com o catálogo da página inicial", () => {
    const ordenar = (lista: readonly string[] = []) => [...lista].sort((a, b) => a.localeCompare(b, "pt-BR"));
    expect(nucleosPaginaInicial).toHaveLength(14);
    for (const nucleo of nucleosPaginaInicial) {
      expect({ id: nucleo.id, municipios: ordenar(referenciaTerritorial[nucleo.id]?.municipios) })
        .toEqual({ id: nucleo.id, municipios: ordenar(nucleo.municipios) });
    }
  });

  it("cada um dos 78 municípios oficiais pertence a exatamente um Núcleo", () => {
    const listados = Object.values(referenciaTerritorial).flatMap(({ municipios }) => municipios);
    expect(new Set(listados).size).toBe(listados.length);
    expect([...listados].sort()).toEqual(municipiosES.map(({ nome }) => nome).sort());
  });
});

describe("município legado em entrevista do Ouvir", () => {
  const rascunho = { instrumento: "gestores_publicos", nucleo_id: "viana-fundao-guarapari", status: "rascunho" };
  const base = { municipio: "Fundão", instrumento: "gestores_publicos", nucleoId: "viana-fundao-guarapari", entrevistaAtual: rascunho, identificacaoAtual: { municipio: "Fundão" } };

  it("preserva o município já gravado em rascunho ou ajustes ao salvar de novo", () => {
    expect(municipioValidoOuvir("Fundão", "viana-fundao-guarapari", "gestores_publicos")).toBe(false);
    expect(municipioLegadoPreservadoOuvir(base)).toBe(true);
    expect(municipioLegadoPreservadoOuvir({ ...base, entrevistaAtual: { ...rascunho, status: "ajustes_solicitados" } })).toBe(true);
  });

  it("usa o campo de município do Setor Produtivo", () => {
    expect(municipioLegadoPreservadoOuvir({
      ...base, instrumento: "setor_produtivo",
      entrevistaAtual: { ...rascunho, instrumento: "setor_produtivo" },
      identificacaoAtual: { municipio_sede: "Fundão" },
    })).toBe(true);
  });

  it("não preserva município novo, outro Núcleo, outro instrumento ou entrevista já enviada", () => {
    expect(municipioLegadoPreservadoOuvir({ ...base, identificacaoAtual: { municipio: "Serra" } })).toBe(false);
    expect(municipioLegadoPreservadoOuvir({ ...base, entrevistaAtual: null, identificacaoAtual: undefined })).toBe(false);
    expect(municipioLegadoPreservadoOuvir({ ...base, entrevistaAtual: { ...rascunho, nucleo_id: "serra" } })).toBe(false);
    expect(municipioLegadoPreservadoOuvir({ ...base, entrevistaAtual: { ...rascunho, instrumento: "inovadores" } })).toBe(false);
    expect(municipioLegadoPreservadoOuvir({ ...base, entrevistaAtual: { ...rascunho, status: "pendente_validacao" } })).toBe(false);
    expect(municipioLegadoPreservadoOuvir({ ...base, entrevistaAtual: { ...rascunho, status: "aprovada" } })).toBe(false);
  });
});

describe("municipiosParaChips", () => {
  it("oculta o chip quando o único município repete o nome do Núcleo", () => {
    expect(municipiosParaChips("Cariacica", ["Cariacica"])).toEqual([]);
    expect(municipiosParaChips("Vitória", ["vitória"])).toEqual([]);
    expect(municipiosParaChips("Vila Velha", ["Vila Velha"])).toEqual([]);
  });

  it("mantém os chips com vários municípios ou quando o nome difere", () => {
    expect(municipiosParaChips("Serra e Fundão", ["Serra", "Fundão"])).toEqual(["Serra", "Fundão"]);
    expect(municipiosParaChips("Litoral Sul", ["Anchieta"])).toEqual(["Anchieta"]);
  });

  it("sinaliza composição ainda não publicada com null", () => {
    expect(municipiosParaChips("Qualquer", [])).toBeNull();
  });
});
