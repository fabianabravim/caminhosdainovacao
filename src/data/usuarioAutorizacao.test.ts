import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { autorizacaoCorrespondeIdentidadeTeste, correspondeEmailConectorTeste, podeAdministrarUsuarios, validarNucleoUsuario } from "./usuarioAutorizacao";

const migrationGlobal = readFileSync(join(process.cwd(), "supabase/migrations/20261208000200_criar_conector_global_autorizado.sql"), "utf8");
const adminFunctions = readFileSync(join(process.cwd(), "src/lib/admin.functions.ts"), "utf8");

describe("configuração territorial de usuários", () => {
  it("permite Conector de teste global sem Núcleo fixo", () => {
    expect(validarNucleoUsuario("CONECTOR", null, true)).toBeNull();
  });

  it("não permite Núcleo fixo em autorização global", () => {
    expect(validarNucleoUsuario("CONECTOR", "serra", true)).toMatch(/sem Núcleo fixo/);
  });

  it("exige Núcleo para Conector comum", () => {
    expect(validarNucleoUsuario("CONECTOR", null, false)).toMatch(/Selecione um Núcleo/);
    expect(validarNucleoUsuario("CONECTOR", "serra", false)).toBeNull();
  });

  it("não concede abrangência global a outros papéis", () => {
    expect(validarNucleoUsuario("ADMINISTRADOR", null, true)).toMatch(/somente para Conectores/);
    expect(validarNucleoUsuario("COORDENACAO", null, true)).toMatch(/somente para Conectores/);
  });

  it("preserva a regra atual de Núcleo para outros papéis", () => {
    expect(validarNucleoUsuario("ADMINISTRADOR", null, false)).toBeNull();
    expect(validarNucleoUsuario("COORDENACAO", null, false)).toBeNull();
  });

  it("desmarcar a opção global sem escolher Núcleo volta a bloquear Conector", () => {
    expect(validarNucleoUsuario("CONECTOR", null, false)).toMatch(/Selecione um Núcleo/);
  });
});

describe("permissão administrativa", () => {
  it("restringe a operação a perfil ativo com papel ADMINISTRADOR", () => {
    expect(podeAdministrarUsuarios(["CONECTOR"], true)).toBe(false);
    expect(podeAdministrarUsuarios(["COORDENACAO"], true)).toBe(false);
    expect(podeAdministrarUsuarios(["ADMINISTRADOR"], false)).toBe(false);
    expect(podeAdministrarUsuarios(["ADMINISTRADOR"], true)).toBe(true);
  });

  it("mantém a validação administrativa e a gravação no RPC protegido", () => {
    expect(migrationGlobal).toContain("private.has_role(p_admin_id, 'ADMINISTRADOR'::public.app_role)");
    expect(migrationGlobal).toContain("WHERE user_id = p_admin_id AND ativo = true");
    expect(migrationGlobal).toContain("IF p_autorizacao_id IS NULL THEN");
    expect(migrationGlobal).toContain("p_role <> 'CONECTOR'::public.app_role OR p_nucleo_id IS NOT NULL");
    expect(migrationGlobal).toContain("FROM PUBLIC, anon, authenticated");
    expect(migrationGlobal).toContain("GRANT EXECUTE ON FUNCTION public.admin_salvar_usuario_autorizado(");
    expect(migrationGlobal).toContain(") TO service_role;");
    expect(adminFunctions).toContain("podeAdministrarUsuarios(");
    expect(adminFunctions).toContain('.eq("user_id", context.userId)');
    expect(adminFunctions).toContain('p_admin_id: context.userId');
    expect(adminFunctions).toContain('.rpc("admin_salvar_usuario_autorizado"');
    expect(adminFunctions).not.toMatch(/from\("conectores_autorizados"\)\s*\.insert/);
  });
});

describe("elegibilidade de exclusão da conta CONECTOR de teste", () => {
  const emailTeste = "conector.caminhosdainovacao@gmail.com";

  it("reconhece somente o endereço exato, sem depender do papel atual", () => {
    expect(correspondeEmailConectorTeste(` ${emailTeste.toUpperCase()} `)).toBe(true);
    expect(correspondeEmailConectorTeste("outro.conector@example.com")).toBe(false);
  });

  it("exige correspondência entre e-mail da autorização e identidade Auth vinculada", () => {
    expect(autorizacaoCorrespondeIdentidadeTeste({
      emailAutorizacao: emailTeste,
      emailAuth: emailTeste,
      claimedBy: "auth-1",
      authUserId: "auth-1",
    })).toBe(true);
    expect(autorizacaoCorrespondeIdentidadeTeste({
      emailAutorizacao: emailTeste,
      emailAuth: "outro@example.com",
      claimedBy: "auth-1",
      authUserId: "auth-1",
    })).toBe(false);
    expect(autorizacaoCorrespondeIdentidadeTeste({
      emailAutorizacao: emailTeste,
      emailAuth: emailTeste,
      claimedBy: "auth-outro",
      authUserId: "auth-1",
    })).toBe(false);
  });
});
