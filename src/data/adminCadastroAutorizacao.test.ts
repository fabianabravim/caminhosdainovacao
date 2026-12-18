import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const adminFunctions = readFileSync(join(process.cwd(), "src/lib/admin.functions.ts"), "utf8");
const adminRoute = readFileSync(join(process.cwd(), "src/routes/_authenticated/admin.tsx"), "utf8");
const entrarRoute = readFileSync(join(process.cwd(), "src/routes/entrar.tsx"), "utf8");

describe("Admin authorization without a password", () => {
  it("uses the protected authorization RPC and rejects credential fields", () => {
    const start = adminFunctions.indexOf("export const salvarUsuario = createServerFn");
    const end = adminFunctions.indexOf("export const alterarStatusUsuario", start);
    const saveFunction = adminFunctions.slice(start, end);

    expect(saveFunction).toContain("}).strict().parse(d)");
    expect(saveFunction).toContain('.rpc("admin_salvar_usuario_autorizado"');
    expect(saveFunction).not.toContain("senhaInicial");
    expect(saveFunction).not.toContain("auth.admin.createUser");
    expect(saveFunction).not.toContain("console.");
    expect(saveFunction).not.toMatch(/senha/i);
    expect(adminRoute).toContain("Usuário autorizado. Peça que a pessoa use 'Primeiro acesso' na tela inicial, com este e-mail, para criar a senha.");
    expect(adminRoute).not.toContain('id="senha-inicial"');
    expect(adminRoute).not.toContain('id="confirmar-senha"');
  });

  it("keeps self-service password creation in the First Access flow", () => {
    expect(entrarRoute).toContain("supabase.auth.signUp");
    expect(entrarRoute).toContain("await vincularPerfilAutorizado()");
  });
});
