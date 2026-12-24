import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COR_TEMA, LINKS_ICONES, META_COMPARTILHAMENTO, URL_IMAGEM_COMPARTILHAMENTO } from "./metaCompartilhamento";

const publico = (arquivo: string) => readFileSync(resolve(process.cwd(), "public", arquivo));
const meta = (chave: string) =>
  META_COMPARTILHAMENTO.find((m) => ("property" in m ? m.property : m.name) === chave)?.content;

/** Largura x altura lidas do cabeçalho IHDR do PNG. */
const dimensoesPng = (arquivo: string) => {
  const b = publico(arquivo);
  expect(b.toString("ascii", 1, 4)).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe("metas de compartilhamento e ícones do site", () => {
  it("og:image é absoluta, termina em /og-rota.png e traz dimensões e texto alternativo", () => {
    expect(meta("og:image")).toBe("https://caminhosdainovacao.vercel.app/og-rota.png");
    expect(meta("og:image")).toMatch(/^https:\/\/.+\/og-rota\.png$/);
    expect(meta("og:image:width")).toBe("1200");
    expect(meta("og:image:height")).toBe("630");
    expect(meta("og:image:alt")).toBe("Logo ROTA da Inovação — Caminhos da Inovação");
    expect(meta("twitter:image")).toBe(URL_IMAGEM_COMPARTILHAMENTO);
    expect(meta("og:site_name")).toBe("Caminhos da Inovação");
    expect(meta("og:locale")).toBe("pt_BR");
    expect(meta("og:url")).toBe("https://caminhosdainovacao.vercel.app/");
    expect(COR_TEMA).toBe("#3E1868");
  });

  it("não repete chaves nem mexe em robots", () => {
    const chaves = META_COMPARTILHAMENTO.map((m) => ("property" in m ? m.property : m.name));
    expect(new Set(chaves).size).toBe(chaves.length);
    expect(chaves).not.toContain("robots");
  });

  it("__root.tsx usa as metas, o twitter:card summary_large_image e os ícones novos", () => {
    const raiz = readFileSync(resolve(process.cwd(), "src/routes/__root.tsx"), "utf8");
    expect(raiz).toContain("...META_COMPARTILHAMENTO");
    expect(raiz).toContain("...LINKS_ICONES");
    expect(raiz).toMatch(/name: "twitter:card", content: "summary_large_image"/);
    expect(raiz.match(/twitter:card/g)).toHaveLength(1);
    expect(raiz.match(/theme-color/g)).toHaveLength(1);
    expect(raiz).not.toMatch(/noindex/);
  });

  it("ícones apontam para arquivos existentes em public/, com as dimensões esperadas", () => {
    expect(LINKS_ICONES.map((l) => [l.rel, l.href])).toEqual([
      ["icon", "/favicon.ico"],
      ["icon", "/favicon-32.png"],
      ["apple-touch-icon", "/apple-touch-icon.png"],
    ]);
    const ico = publico("favicon.ico");
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
    expect(dimensoesPng("favicon-32.png")).toEqual([32, 32]);
    expect(dimensoesPng("apple-touch-icon.png")).toEqual([180, 180]);
    expect(dimensoesPng("og-rota.png")).toEqual([1200, 630]);
  });
});
