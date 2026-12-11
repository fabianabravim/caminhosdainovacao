import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nucleos } from "@/components/home-institutional/nucleos";

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigateMock }));

import { MapaNucleosTerritorios } from "./MapaNucleosTerritorios";

let touch = false;
beforeEach(() => {
  navigateMock.mockClear();
  touch = false;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(hover: none)" ? touch : false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: query === "(hover: none)" ? touch : false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("MapaNucleosTerritorios navigation", () => {
  it("navigates directly from a desktop polygon and has no fixed profile card", async () => {
    const { container } = render(<MapaNucleosTerritorios />);
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 15000 });
    fireEvent.click(container.querySelector('[data-area-nucleo="serra"]')!);
    expect(navigateMock).toHaveBeenCalledWith({ to: "/territorio/$nucleoId", params: { nucleoId: "serra" } });
    expect(screen.queryByText("Ver perfil territorial")).toBeNull();
    expect(screen.queryByText("Explorar meu território")).toBeNull();
  }, 20000);

  it("shows a name on the first touch and opens that profile on the next touch", async () => {
    touch = true;
    const { container } = render(<MapaNucleosTerritorios />);
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 15000 });
    const vitoria = container.querySelector('[data-area-nucleo="vitoria"]')!;
    fireEvent.pointerEnter(vitoria, { pointerType: "touch", clientX: 40, clientY: 50 });
    fireEvent.click(vitoria);
    expect(screen.getByRole("tooltip").textContent).toBe(nucleos.find((nucleo) => nucleo.id === "vitoria")?.nome);
    expect(navigateMock).not.toHaveBeenCalled();
    fireEvent.pointerLeave(vitoria, { pointerType: "touch" });
    expect(screen.getByRole("tooltip").textContent).toBe(nucleos.find((nucleo) => nucleo.id === "vitoria")?.nome);
    fireEvent.pointerEnter(vitoria, { pointerType: "touch", clientX: 40, clientY: 50 });
    fireEvent.click(vitoria);
    expect(navigateMock).toHaveBeenCalledWith({ to: "/territorio/$nucleoId", params: { nucleoId: "vitoria" } });
  }, 20000);
});
