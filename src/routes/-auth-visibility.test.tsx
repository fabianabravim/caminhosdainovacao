import { act, cleanup, render } from "@testing-library/react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { Route } from "./__root";

const { inscrever, invalidar } = vi.hoisted(() => ({ inscrever: vi.fn(), invalidar: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { onAuthStateChange: inscrever } } }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<typeof import("@tanstack/react-router")>(),
  useRouter: () => ({ invalidate: invalidar }),
  Outlet: () => <div />,
}));
vi.mock("@/context/JornadaContext", () => ({
  JornadaProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("ignora a recuperação da mesma sessão ao voltar do seletor nativo e mantém a revalidação de eventos reais", () => {
  const queryClient = new QueryClient();
  const invalidarConsultas = vi.spyOn(queryClient, "invalidateQueries");
  const unsubscribe = vi.fn();
  vi.spyOn(Route, "useRouteContext").mockReturnValue({ queryClient });
  inscrever.mockReturnValue({ data: { subscription: { unsubscribe } } });
  const Component = Route.options.component!;
  render(<Component />);
  const notificar = inscrever.mock.calls[0]?.[0] as (evento: AuthChangeEvent, sessao: Pick<Session, "user"> | null) => void;
  const sessao = (id: string) => ({ user: { id, app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "" } });
  act(() => {
    notificar("INITIAL_SESSION", sessao("autor"));
    notificar("SIGNED_IN", sessao("autor"));
    notificar("SIGNED_IN", sessao("autor"));
  });
  expect(invalidar).not.toHaveBeenCalled();
  expect(invalidarConsultas).not.toHaveBeenCalled();
  act(() => {
    notificar("USER_UPDATED", sessao("autor"));
    notificar("SIGNED_IN", sessao("outro"));
    notificar("SIGNED_OUT", null);
    notificar("SIGNED_IN", sessao("autor"));
    notificar("SIGNED_IN", sessao("autor"));
  });
  expect(invalidar).toHaveBeenCalledTimes(4);
  expect(invalidarConsultas).toHaveBeenCalledTimes(3);
});
