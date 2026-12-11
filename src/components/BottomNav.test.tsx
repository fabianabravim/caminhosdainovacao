import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";

const authState = vi.hoisted(() => ({
  getUser: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode | ((props: { isActive: boolean }) => ReactNode); to: string }) => (
    <a href={to}>{typeof children === "function" ? children({ isActive: false }) : children}</a>
  ),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: authState.getUser },
    from: () => ({ select: authState.select }),
  },
}));

afterEach(cleanup);
beforeEach(() => {
  authState.getUser.mockReset().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
  authState.select.mockReset().mockReturnValue({ eq: authState.eq });
  authState.eq.mockReset().mockResolvedValue({ data: [{ role: "CONECTOR" }], error: null });
});

describe("BottomNav", () => {
  it("oculta a navegação para COORDENACAO", async () => {
    authState.eq.mockResolvedValue({ data: [{ role: "COORDENACAO" }], error: null });
    render(<BottomNav />);

    await waitFor(() => expect(screen.queryByRole("navigation")).toBeNull());
  });

  it("oculta a navegação para ADMINISTRADOR", async () => {
    authState.eq.mockResolvedValue({ data: [{ role: "ADMINISTRADOR" }], error: null });
    render(<BottomNav />);

    await waitFor(() => expect(screen.queryByRole("navigation")).toBeNull());
  });

  it("prioriza o bloqueio administrativo se houver mais de um papel retornado", async () => {
    authState.eq.mockResolvedValue({ data: [{ role: "CONECTOR" }, { role: "ADMINISTRADOR" }], error: null });
    render(<BottomNav />);

    await waitFor(() => expect(screen.queryByRole("navigation")).toBeNull());
  });

  it("mantém a navegação do CONECTOR", async () => {
    render(<BottomNav />);

    expect(await screen.findByRole("navigation")).toBeTruthy();
    expect(screen.getByText("Territ\u00f3rios")).toBeTruthy();
    expect(screen.getByText("Miss\u00f5es")).toBeTruthy();
    expect(screen.getByText("Vis\u00e3o geral")).toBeTruthy();
    expect(screen.getByText("Perfil")).toBeTruthy();
  });

  it("mantém o rodapé oculto se a sessão não puder ser confirmada", async () => {
    authState.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    render(<BottomNav />);

    await waitFor(() => expect(screen.queryByRole("navigation")).toBeNull());
  });

  it("mantém o rodapé oculto se o papel não puder ser consultado", async () => {
    authState.eq.mockResolvedValueOnce({ data: null, error: { message: "consulta indisponível" } });
    render(<BottomNav />);

    await waitFor(() => expect(screen.queryByRole("navigation")).toBeNull());
  });
});
