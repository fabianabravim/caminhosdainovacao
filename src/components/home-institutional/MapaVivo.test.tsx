import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapaVivo } from "./MapaVivo";
import { nucleos } from "./nucleos";
import { ES_VIEWBOX } from "./geoES";

afterEach(cleanup);

describe("Territórios map", () => {
  it("selects every complete label directly, including nearby metropolitan nuclei", () => {
    const select = vi.fn();
    const { container } = render(<MapaVivo conexoes={[]} territorios onSelecionar={select} />);
    for (const nucleo of nucleos) {
      const node = container.querySelector(`[data-nucleo="${nucleo.id}"]`)!;
      const label = node.querySelector(".home-territory-label")!;
      expect([...label.querySelectorAll("tspan")].map((line) => line.textContent).join(" ")).toBe(
        nucleo.nome,
      );
      fireEvent.click(node.querySelector(".home-territory-label-target")!);
      expect(select).toHaveBeenLastCalledWith(nucleo.id);
    }
    expect(select).toHaveBeenCalledTimes(14);
  });

  it("supports Enter and Space and exposes the selected state", () => {
    const select = vi.fn();
    render(<MapaVivo conexoes={[]} territorios selecionado="vila-velha" onSelecionar={select} />);
    const button = screen.getByRole("button", { name: "Explorar núcleo Vila Velha" });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyDown(button, { key: " " });
    expect(select.mock.calls).toEqual([["vila-velha"], ["vila-velha"]]);
    expect(
      screen.getByRole("button", { name: "Explorar núcleo Vitória" }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("keeps the default map viewport and isolates gradient/filter references", () => {
    const { container } = render(
      <>
        <MapaVivo conexoes={[]} heroLabels />
        <MapaVivo conexoes={[]} territorios />
      </>,
    );
    const maps = container.querySelectorAll("svg");
    expect(maps[0]!.getAttribute("viewBox")).toBe(ES_VIEWBOX);
    expect(maps[0]!.getAttribute("role")).toBe("img");
    expect(maps[1]!.getAttribute("role")).toBe("group");
    const ids = [...container.querySelectorAll("defs [id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const map of maps) {
      const fill = map.querySelector('path.anim-mapa-fill[stroke="none"]')!.getAttribute("fill")!;
      expect(fill).toBe(`url(#${map.querySelector("linearGradient")!.id})`);
    }
  });

  it("renders the 14 territorial areas only in ES em Rede and selects the clicked area", async () => {
    const select = vi.fn();
    const { container, rerender } = render(<><MapaVivo conexoes={[]} heroLabels /><MapaVivo conexoes={[]} territorios onSelecionar={select} /></>);
    const maps = container.querySelectorAll("svg");
    await waitFor(() => expect(maps[1]!.querySelectorAll("[data-area-nucleo]")).toHaveLength(14));
    expect(maps[0]!.querySelectorAll("[data-area-nucleo]")).toHaveLength(0);
    const areas = [...maps[1]!.querySelectorAll("[data-area-nucleo]")];
    expect(new Set(areas.map((area) => area.getAttribute("data-area-nucleo")))).toEqual(new Set(nucleos.map((n) => n.id)));
    const serra = maps[1]!.querySelector('[data-area-nucleo="serra"]')!;
    expect(serra.getAttribute("fill")).toBe("#EDE8F5");
    fireEvent.mouseEnter(serra);
    expect(serra.getAttribute("fill")).toBe("#C5B7DF");
    fireEvent.click(serra);
    expect(select).toHaveBeenCalledWith("serra");
    rerender(<><MapaVivo conexoes={[]} heroLabels /><MapaVivo conexoes={[]} territorios selecionado="serra" onSelecionar={select} /></>);
    expect(maps[1]!.querySelector('[data-area-nucleo="serra"]')!.getAttribute("fill")).toBe("#7F6AAF");
  });

  it("reuses territorial geometry in the Home hero with its own visual treatment", async () => {
    const select = vi.fn();
    const hover = vi.fn();
    const { container, rerender } = render(<><MapaVivo conexoes={[]} heroLabels divisoesHero onSelecionar={select} onHover={hover} /><MapaVivo conexoes={[]} territorios /></>);
    const [hero, territorio] = container.querySelectorAll("svg");
    await waitFor(() => expect(hero!.querySelectorAll("[data-area-nucleo]")).toHaveLength(14));
    await waitFor(() => expect(territorio!.querySelectorAll("[data-area-nucleo]")).toHaveLength(14));
    for (const nucleo of nucleos) {
      const areaHero = hero!.querySelector(`[data-area-nucleo="${nucleo.id}"]`)!;
      const areaTerritorio = territorio!.querySelector(`[data-area-nucleo="${nucleo.id}"]`)!;
      expect(areaHero.getAttribute("d")).toBe(areaTerritorio.getAttribute("d"));
      expect(areaHero.getAttribute("fill")).toBe("transparent");
      expect(areaHero.getAttribute("stroke")).toBe("#C9BFDC");
      expect(areaTerritorio.getAttribute("stroke")).toBe("#9D8BBD");
    }
    const serra = hero!.querySelector('[data-area-nucleo="serra"]')!;
    fireEvent.mouseEnter(serra);
    expect(serra.getAttribute("fill")).toBe("#C5B7DF");
    expect(hover).toHaveBeenLastCalledWith("serra");
    fireEvent.click(serra);
    expect(select).toHaveBeenLastCalledWith("serra");
    const labelCaparao = [...hero!.querySelectorAll(".hero-map-label")].find((label) => label.textContent === "Caparaó")!;
    fireEvent.mouseEnter(labelCaparao);
    expect(hover).toHaveBeenLastCalledWith("caparao");
    fireEvent.click(labelCaparao);
    expect(select).toHaveBeenLastCalledWith("caparao");
    rerender(<><MapaVivo conexoes={[]} heroLabels divisoesHero selecionado="serra" onSelecionar={select} onHover={hover} /><MapaVivo conexoes={[]} territorios /></>);
    expect(hero!.querySelector('[data-area-nucleo="serra"]')!.getAttribute("fill")).toBe("#7F6AAF");
  });
});
