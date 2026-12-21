import { isRedirect } from "@tanstack/react-router";
import { expect, it } from "vitest";
import { Route } from "./indicadores-nucleos";

it("/indicadores-nucleos (Movimento dos Territórios) só redireciona para /mapa, sem conteúdo próprio", () => {
  expect(Route.options.component).toBeUndefined();
  expect(Route.options.head).toBeUndefined();
  let lancado: unknown;
  try {
    (Route.options.beforeLoad as () => void)();
  } catch (erro) {
    lancado = erro;
  }
  expect(isRedirect(lancado)).toBe(true);
  expect((lancado as { options: { to: string } }).options.to).toBe("/mapa");
});
