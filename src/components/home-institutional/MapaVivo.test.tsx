import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapaVivo } from "./MapaVivo";
import { nucleos } from "./nucleos";

afterEach(cleanup);

describe("MapaVivo territorial interactions", () => {
  it("renders 14 accessible territorial polygons without fixed name labels", async () => {
    const { container } = render(<MapaVivo conexoes={[]} territorios labels />);
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 10000 });
    expect(container.querySelectorAll("svg text")).toHaveLength(0);
    expect(container.querySelectorAll("svg circle, svg animateMotion")).toHaveLength(0);
    for (const nucleo of nucleos) {
      expect(screen.getByRole("button", { name: `Núcleo ${nucleo.nome}` }).getAttribute("tabindex")).toBe("0");
    }
  }, 20000);

  it("shows the full name on pointer hover and selects the polygon on click", async () => {
    const select = vi.fn();
    const hover = vi.fn();
    const { container } = render(<MapaVivo conexoes={[]} territorios onSelecionar={select} onHoverArea={hover} />);
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 10000 });
    const serra = container.querySelector('[data-area-nucleo="serra"]')!;
    fireEvent.pointerEnter(serra, { pointerType: "mouse", clientX: 120, clientY: 140 });
    expect(hover).toHaveBeenLastCalledWith({ id: "serra", clientX: 120, clientY: 140 });
    fireEvent.click(serra);
    expect(select).toHaveBeenCalledWith("serra");
    expect(serra.getAttribute("aria-label")).toBe(`Núcleo ${nucleos.find((item) => item.id === "serra")?.nome}`);
  }, 20000);

  it("announces a touched polygon, supports keyboard selection, and highlights selection", async () => {
    const select = vi.fn();
    const hover = vi.fn();
    const { container, rerender } = render(<MapaVivo conexoes={[]} territorios onSelecionar={select} onHoverArea={hover} />);
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 10000 });
    const vitoria = container.querySelector('[data-area-nucleo="vitoria"]')!;
    fireEvent.pointerEnter(vitoria, { pointerType: "touch", clientX: 60, clientY: 80 });
    expect(hover).toHaveBeenLastCalledWith({ id: "vitoria", clientX: 60, clientY: 80 });
    fireEvent.click(vitoria);
    expect(select).toHaveBeenLastCalledWith("vitoria");
    fireEvent.keyDown(vitoria, { key: "Enter" });
    expect(select).toHaveBeenCalledWith("vitoria");
    rerender(<MapaVivo conexoes={[]} territorios selecionado="vitoria" onSelecionar={select} />);
    expect(vitoria.getAttribute("aria-pressed")).toBe("true");
    expect(vitoria.getAttribute("stroke-width")).toBe("2.2");
  }, 20000);
});
