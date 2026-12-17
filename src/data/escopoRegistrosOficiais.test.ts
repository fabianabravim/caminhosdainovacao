import { describe, expect, it } from "vitest";
import { identificarConectoresExcluidos } from "@/data/escopoRegistrosOficiais";

describe("exclusão de registros não oficiais por Conector", () => {
  it("unifica conta global de teste, autorizacões demonstrativas e identidade de teste", () => {
    const resultado = identificarConectoresExcluidos([
      { claimed_by: "global", email: "global@example.org", demonstrativo: false, global_test_scope: true },
      { claimed_by: "demo", email: "demo@example.org", demonstrativo: true, global_test_scope: false },
      { claimed_by: "identity", email: "conector.caminhosdainovacao@gmail.com", demonstrativo: false, global_test_scope: false },
      { claimed_by: null, email: "unclaimed@example.org", demonstrativo: true, global_test_scope: false },
    ]);

    expect(resultado.idsTeste).toEqual(new Set(["global", "identity"]));
    expect(resultado.idsDemonstrativos).toEqual(new Set(["demo"]));
    expect(resultado.idsExcluidos).toEqual(new Set(["global", "identity", "demo"]));
  });
});
