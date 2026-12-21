import { isRedirect } from "@tanstack/react-router";
import { expect, it } from "vitest";
import { Route } from "./ranking";

it("/ranking redireciona direto para /mapa, sem salto por /indicadores-nucleos", () => {
  expect(Route.options.component).toBeUndefined();
  let lancado: unknown;
  try {
    (Route.options.beforeLoad as () => void)();
  } catch (erro) {
    lancado = erro;
  }
  expect(isRedirect(lancado)).toBe(true);
  expect((lancado as { options: { to: string } }).options.to).toBe("/mapa");
});
