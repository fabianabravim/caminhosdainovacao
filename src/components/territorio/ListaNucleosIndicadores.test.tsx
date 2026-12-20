import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ListaNucleosIndicadores } from "./ListaNucleosIndicadores";

describe("ListaNucleosIndicadores", () => {
  it("exibe os nomes vigentes dos Núcleos sem alterar sua identificação", () => {
    const { container } = render(<ListaNucleosIndicadores />);
    const lista = within(container.querySelector("ul")!);
    expect(lista.getAllByRole("listitem")).toHaveLength(14);
    expect(screen.getByText("Serra e Fundão")).toBeTruthy();
    expect(screen.getByText("Guarapari e Viana")).toBeTruthy();
  });
});
