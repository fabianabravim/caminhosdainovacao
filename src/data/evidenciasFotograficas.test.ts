import { describe, expect, it } from "vitest";
import jpeg from "jpeg-js";
import { dimensoesFoto, erroEvidencias, MAX_BYTES_FOTO } from "@/lib/evidenciasFotograficas";
import { lerFotoLimitada, validarFotoProcessada } from "@/lib/evidenciasFotograficas.server";

function imagem(largura = 4, altura = 3, comentarios: string[] = []) {
  return jpeg.encode({ width: largura, height: altura, data: new Uint8Array(largura * altura * 4).fill(230), comments: comentarios }, 85).data;
}

describe("evidências fotográficas", () => {
  it("preserva a exigência padrão e permite anexos opcionais somente quando solicitado", () => {
    expect(erroEvidencias([], true, false)).toContain("pelo menos uma foto");
    expect(erroEvidencias([], true, false, false)).toBeUndefined();
  });
  it("redimensiona proporcionalmente e preserva dimensões menores", () => {
    expect(dimensoesFoto(4000, 3000)).toEqual({ largura: 2048, altura: 1536 });
    expect(dimensoesFoto(1200, 500)).toEqual({ largura: 1200, altura: 500 });
  });

  it("distingue rascunhos de envios e exige fontes em dados secundários", () => {
    const foto = { chave: "a", fonte: "" };
    expect(erroEvidencias([], false, true)).toBeUndefined();
    expect(erroEvidencias([], true, false)).toMatch(/pelo menos uma/);
    expect(erroEvidencias(Array.from({ length: 11 }, () => foto), false, false)).toMatch(/dez/);
    expect(erroEvidencias([foto], true, true)).toMatch(/fonte/);
    expect(erroEvidencias([{ ...foto, fonte: "IJSN · Diagnóstico territorial" }], true, true)).toBeUndefined();
  });

  it("rejeita bytes inválidos e JPEG com dimensões acima da política", () => {
    expect(() => validarFotoProcessada(new Uint8Array([255, 216, 255, 217]))).toThrow();
    expect(() => validarFotoProcessada(imagem(2049, 1))).toThrow(/2.048/);
    expect(() => validarFotoProcessada(new Uint8Array(MAX_BYTES_FOTO + 1))).toThrow(/2 MB/);
  });

  it("reencodifica uma imagem real e remove comentários dos metadados", () => {
    const validada = jpeg.decode(validarFotoProcessada(imagem(4, 3, ["comentário original"])));
    expect({ largura: validada.width, altura: validada.height }).toEqual({ largura: 4, altura: 3 });
    expect(validada.comments).toBeUndefined();
  });

  it("limita a leitura mesmo sem Content-Length", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_BYTES_FOTO));
        controller.enqueue(new Uint8Array(1));
        controller.close();
      },
    });
    await expect(lerFotoLimitada(stream)).rejects.toThrow(/2 MB/);
  });
});
