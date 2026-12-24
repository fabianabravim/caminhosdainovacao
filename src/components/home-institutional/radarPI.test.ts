import { describe, expect, it } from "vitest";
import * as radarPI from "./radarPI";
import { FONTE_RADAR_PI, INDICACOES_GEOGRAFICAS_ES, imagemIndicacaoValida, resumoIndicacoesGeograficas } from "./radarPI";
import { ICONES_IG } from "./IndicacoesGeograficasSection";

describe("radarPI (INPI, julho de 2026)", () => {
  it("tem 11 IGs: 9 indicações de procedência e 2 denominações de origem; 9 de alimentos", () => {
    expect(INDICACOES_GEOGRAFICAS_ES).toHaveLength(11);
    const resumo = resumoIndicacoesGeograficas();
    expect(resumo).toMatchObject({ total: 11, procedencia: 9, origem: 2, alimentos: 9 });
    expect(resumo.texto).toBe(
      "11 reconhecidas pelo INPI — 9 indicações de procedência e 2 denominações de origem; 9 das 11 são de alimentos",
    );
    for (const ig of INDICACOES_GEOGRAFICAS_ES) {
      expect(ig.nome.trim()).not.toBe("");
      expect(ig.produto.trim()).not.toBe("");
      expect(Number.isInteger(ig.ano)).toBe(true);
      expect(ig.ano).toBeGreaterThanOrEqual(2011);
    }
  });

  it("usa uma única fonte, sem url por padrão", () => {
    expect(FONTE_RADAR_PI.texto).toBe("INPI — Radar Tecnológico: Utilização do sistema de PI por depositantes do Espírito Santo (julho de 2026)");
    expect(FONTE_RADAR_PI.url ?? "").toBe("");
  });

  it("não guarda mais os números de patentes, programas, marcas e desenhos", () => {
    expect(Object.keys(radarPI).sort()).toEqual(
      [
        "FONTE_RADAR_PI",
        "IGS_DE_ALIMENTOS",
        "INDICACOES_GEOGRAFICAS_ES",
        "SUBTITULO_INDICACOES_GEOGRAFICAS",
        "TEXTO_INDICACOES_GEOGRAFICAS",
        "TITULO_CARTAO_INDICACOES_GEOGRAFICAS",
        "imagemIndicacaoValida",
        "resumoIndicacoesGeograficas",
      ].sort(),
    );
    // As constantes de texto não trazem números.
    for (const chave of ["SUBTITULO_INDICACOES_GEOGRAFICAS", "TEXTO_INDICACOES_GEOGRAFICAS", "TITULO_CARTAO_INDICACOES_GEOGRAFICAS"] as const) {
      expect(radarPI[chave]).not.toMatch(/\d/);
    }
  });

  it("toda IG tem chave de ícone existente no mapa e nenhuma imagem preenchida por enquanto", () => {
    for (const ig of INDICACOES_GEOGRAFICAS_ES) {
      expect(Object.keys(ICONES_IG)).toContain(ig.icone);
      expect(ICONES_IG[ig.icone]).toBeTruthy();
      if (ig.imagem) expect(imagemIndicacaoValida(ig.imagem)).toBe(true);
    }
    expect(INDICACOES_GEOGRAFICAS_ES.filter((ig) => ig.imagem)).toHaveLength(0);
    expect(Object.fromEntries(INDICACOES_GEOGRAFICAS_ES.map((ig) => [`${ig.nome} — ${ig.produto}`, ig.icone]))).toEqual({
      "Goiabeiras — Panelas de barro": "panela",
      "Cachoeiro de Itapemirim — Mármore": "pedra",
      "Linhares — Cacau em amêndoas": "planta",
      "Região São Bento de Urânia — Inhame": "raiz",
      "Venda Nova do Imigrante — Socol": "carne",
      "Caparaó — Café": "cafe",
      "Montanhas do Espírito Santo — Café": "cafe",
      "Espírito Santo — Café conilon": "cafe",
      "Espírito Santo — Pimenta-do-reino": "pimenta",
      "São Mateus — Pimenta-rosa": "pimenta",
      "Sapê do Norte — Beiju": "grao",
    });
  });

  it("radarPI.ts continua guardando o ano de registro de cada IG (só não é exibido)", () => {
    expect(INDICACOES_GEOGRAFICAS_ES.map((ig) => ig.ano)).toEqual([2011, 2012, 2012, 2016, 2018, 2021, 2021, 2021, 2022, 2023, 2024]);
  });

  it("imagem só vale com src, alt e crédito preenchidos", () => {
    expect(imagemIndicacaoValida(undefined)).toBe(false);
    expect(imagemIndicacaoValida({ src: "/a.jpg", alt: "", credito: "X" })).toBe(false);
    expect(imagemIndicacaoValida({ src: "/a.jpg", alt: "Algo", credito: "  " })).toBe(false);
    expect(imagemIndicacaoValida({ src: "", alt: "Algo", credito: "X" })).toBe(false);
    expect(imagemIndicacaoValida({ src: "/a.jpg", alt: "Algo", credito: "X" })).toBe(true);
  });
});
