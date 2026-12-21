import { isRedirect } from "@tanstack/react-router";
import { expect, it } from "vitest";
import { Route } from "./descobertas";

it("/descobertas continua existindo só para redirecionar a /mapa (que exige login)", () => {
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
