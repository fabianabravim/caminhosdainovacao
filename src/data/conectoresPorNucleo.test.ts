import { describe, expect, it } from "vitest";
import { contarConectoresPorNucleo } from "./conectoresPorNucleo";

describe("contarConectoresPorNucleo", () => {
  it("inclui autorização ativa aguardando primeiro acesso e agrupa pelo Núcleo", () => {
    const resultado = contarConectoresPorNucleo([
      { nucleo_id: "cariacica", role: "CONECTOR", ativo: true },
      { nucleo_id: "serra", role: "CONECTOR", ativo: false },
      { nucleo_id: "serra", role: "COORDENACAO", ativo: true },
      { nucleo_id: null, role: "CONECTOR", ativo: true },
    ]);

    expect(resultado).toEqual({ cariacica: 1 });
  });
});
