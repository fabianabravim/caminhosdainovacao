import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MapaVivo } from "./MapaVivo";

describe("legacy map import", () => {
  it("uses the shared polygon map and does not render fixed labels", async () => {
    const { container } = render(<MapaVivo conexoes={[]} divisoesHero />);
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 15000 });
    expect(container.querySelectorAll("svg text")).toHaveLength(0);
  }, 20000);
});
