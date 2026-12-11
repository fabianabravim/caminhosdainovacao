import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHeroMapInteraction } from "./useHeroMapInteraction";

describe("Home map tooltip timing", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("opens after 350 ms and cancels a pending tooltip when leaving or changing nuclei", () => {
    const { result } = renderHook(() => useHeroMapInteraction());
    act(() => result.current.alterarHover("caparao"));
    act(() => vi.advanceTimersByTime(349));
    expect(result.current.popup).toBeNull();
    act(() => result.current.alterarHover(null));
    act(() => vi.advanceTimersByTime(400));
    expect(result.current.popup).toBeNull();
    act(() => result.current.alterarHover("caparao"));
    act(() => vi.advanceTimersByTime(200));
    act(() => result.current.alterarHover("centro-sul"));
    act(() => vi.advanceTimersByTime(350));
    expect(result.current.popup).toBe("centro-sul");
  });

  it("keeps the tooltip reachable, selects immediately and closes on request", () => {
    const { result } = renderHook(() => useHeroMapInteraction());
    act(() => result.current.alterarHover("serra"));
    act(() => vi.advanceTimersByTime(350));
    act(() => result.current.alterarHover(null));
    act(() => vi.advanceTimersByTime(150));
    act(() => result.current.manterPopup("serra"));
    act(() => vi.advanceTimersByTime(300));
    expect(result.current.popup).toBe("serra");
    act(() => result.current.selecionarNucleo("litoral-sul"));
    expect(result.current.selecionado).toBe("litoral-sul");
    expect(result.current.popup).toBe("litoral-sul");
    act(() => result.current.fechar());
    expect(result.current.popup).toBeNull();
    expect(result.current.selecionado).toBeNull();
  });
});
