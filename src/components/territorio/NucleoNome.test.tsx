import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NucleoNome } from "./NucleoNome";

describe("NucleoNome", () => {
  it.each([
    ["vila-velha", "Vila Velha", "Núcleo Vila Velha"],
    ["serra", "Serra e Fundão", "Núcleo Serra e Fundão"],
    ["viana-fundao-guarapari", "Guarapari e Viana", "Núcleo Guarapari e Viana"],
  ] as const)("renderiza %s com o nome vigente", (nucleoId, nomeBanco, esperado) => {
    render(<NucleoNome nucleoId={nucleoId} nomeBanco={nomeBanco} />);
    expect(screen.getByText(esperado)).toBeTruthy();
  });

  it("mantém Atuação transversal para um perfil sem Núcleo", () => {
    render(<NucleoNome nucleoId="" />);
    expect(screen.getByText("Atuação transversal")).toBeTruthy();
  });
});
