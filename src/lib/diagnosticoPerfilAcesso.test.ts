import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { consultarDiagnosticoDaSessao, verificarPermissaoDiagnostico } from "@/lib/diagnosticoPerfilAcesso.server";
import { podeAcessarDiagnosticoPerfilAcesso, registrarFalhaDiagnostico } from "@/lib/diagnosticoPerfilAcesso";

type Fixture = {
  sessionUser?: { id: string; email: string } | null;
  role?: { role: string } | null;
  profile?: { ativo: boolean; nucleo_id: string | null } | null;
  authorization?: { role: string; nucleo_id: string | null; claimed_by: string | null } | null;
  authError?: { message: string } | null;
  permissionError?: { code: string; message: string } | null;
};

function clients(fixture: Fixture) {
  const filters: Array<{ table: string; column: string; value: string }> = [];
  const sessionClient = {
    auth: { getUser: vi.fn(async () => ({ data: { user: fixture.sessionUser ?? null }, error: fixture.authError ?? null })) },
    from: vi.fn((table: string) => ({
      select: vi.fn(() => ({
        eq: vi.fn((column: string, value: string) => {
          filters.push({ table, column, value });
          const response = {
            data: table === "user_roles" ? fixture.role ? [fixture.role] : [] : fixture.profile ?? null,
            error: fixture.permissionError ?? null,
          };
          return {
            maybeSingle: vi.fn(async () => ({
              data: table === "user_roles" ? fixture.role ?? null : fixture.profile ?? null,
              error: fixture.permissionError ?? null,
            })),
            then: (resolve: (value: typeof response) => unknown) => Promise.resolve(response).then(resolve),
          };
        }),
      })),
    })),
  };
  const adminClient = {
    from: vi.fn((table: string) => ({
      select: vi.fn(() => ({
        eq: vi.fn((column: string, value: string) => {
          filters.push({ table, column, value });
          return { maybeSingle: vi.fn(async () => ({ data: fixture.authorization ?? null, error: null })) };
        }),
      })),
    })),
  };
  return {
    sessionClient: sessionClient as unknown as SupabaseClient<Database>,
    adminClient: adminClient as unknown as SupabaseClient<Database>,
    filters,
    adminFrom: adminClient.from,
    sessionFrom: sessionClient.from,
  };
}

const baseFixture: Fixture = {
  sessionUser: { id: "auth-user", email: "self@example.test" },
  role: { role: "CONECTOR" },
  profile: { ativo: true, nucleo_id: "serra" },
  authorization: { role: "CONECTOR", nucleo_id: "serra", claimed_by: "auth-user" },
};

describe("diagnóstico de perfil e acesso no servidor", () => {
  it("filtra perfil e papel pelo user_id da sessão e autorização pelo e-mail autenticado", async () => {
    const clientsForTest = clients(baseFixture);
    const result = await consultarDiagnosticoDaSessao(
      clientsForTest.sessionClient,
      "auth-user",
      clientsForTest.adminClient,
    );

    expect(result.situacao).toBe("Consistente");
    expect(clientsForTest.filters).toEqual([
      { table: "user_roles", column: "user_id", value: "auth-user" },
      { table: "perfis", column: "user_id", value: "auth-user" },
      { table: "conectores_autorizados", column: "email", value: "self@example.test" },
    ]);
  });

  it("recusa sessão ausente, erro de autenticação ou divergência das claims antes de consultar tabelas", async () => {
    for (const fixture of [
      { ...baseFixture, sessionUser: null },
      { ...baseFixture, authError: { message: "invalid session" } },
    ]) {
      const testClients = clients(fixture);
      await expect(consultarDiagnosticoDaSessao(testClients.sessionClient, "auth-user", testClients.adminClient)).rejects.toThrow();
      expect(testClients.sessionFrom).not.toHaveBeenCalled();
      expect(testClients.adminFrom).not.toHaveBeenCalled();
    }

    const mismatch = clients(baseFixture);
    await expect(consultarDiagnosticoDaSessao(mismatch.sessionClient, "another-user", mismatch.adminClient)).rejects.toThrow();
    expect(mismatch.sessionFrom).not.toHaveBeenCalled();
    expect(mismatch.adminFrom).not.toHaveBeenCalled();
  });

  it("detecta papel, núcleo e claimed_by divergentes sem retornar o ID da outra conta", async () => {
    const testClients = clients({
      ...baseFixture,
      role: { role: "ADMINISTRADOR" },
      authorization: { role: "CONECTOR", nucleo_id: null, claimed_by: "other-user" },
    });
    const result = await consultarDiagnosticoDaSessao(testClients.sessionClient, "auth-user", testClients.adminClient);

    expect(result.situacao).toBe("Inconsistência identificada");
    expect(result.causas).toContain("papel_incorreto");
    expect(result.causas).toContain("vinculo_claimed_by_divergente");
    expect(result.causas).toContain("nucleo_autorizacao_ausente");
    expect(JSON.stringify(result)).not.toContain("other-user");
  });

  it("classifica a falha de RLS nas tabelas próprias como consulta não verificável", async () => {
    const testClients = clients(baseFixture);
    const failingClient = {
      ...testClients.sessionClient,
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({ maybeSingle: vi.fn(async () => ({ data: null, error: { code: "42501", message: "permission denied" } })) })),
        })),
      })),
    } as unknown as SupabaseClient<Database>;
    const result = await consultarDiagnosticoDaSessao(failingClient, "auth-user", testClients.adminClient);
    expect(result.situacao).toBe("Não foi possível verificar");
    expect(result.papel.codigo).toBe("42501");
  });
});

describe("permissão e logs do diagnóstico", () => {
  it.each(["ADMINISTRADOR", "COORDENACAO"])("autoriza perfil ativo %s", async (role) => {
    const testClients = clients({ ...baseFixture, role: { role } });
    await expect(verificarPermissaoDiagnostico(testClients.sessionClient, "auth-user")).resolves.toBe(true);
    expect(testClients.filters).toEqual([
      { table: "user_roles", column: "user_id", value: "auth-user" },
      { table: "perfis", column: "user_id", value: "auth-user" },
    ]);
  });

  it("nega Connector e perfis inativos", async () => {
    expect(podeAcessarDiagnosticoPerfilAcesso("CONECTOR", true)).toBe(false);
    expect(podeAcessarDiagnosticoPerfilAcesso("ADMINISTRADOR", false)).toBe(false);
    expect(podeAcessarDiagnosticoPerfilAcesso("COORDENACAO", false)).toBe(false);
    const testClients = clients({ ...baseFixture, role: { role: "CONECTOR" } });
    await expect(verificarPermissaoDiagnostico(testClients.sessionClient, "auth-user")).resolves.toBe(false);
  });

  it("falha fechada e registra somente detalhes técnicos não sensíveis", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const testClients = clients({ ...baseFixture, permissionError: { code: "42501", message: "email secret@example.test token-123" } });
      await expect(verificarPermissaoDiagnostico(testClients.sessionClient, "auth-user")).rejects.toThrow();
      registrarFalhaDiagnostico("consulta_teste", { code: "42501", status: 403, message: "secret@example.test" });
      const logs = JSON.stringify(warn.mock.calls);
      expect(logs).toContain("42501");
      expect(logs).not.toContain("secret@example.test");
      expect(logs).not.toContain("token-123");
    } finally {
      warn.mockRestore();
    }
  });
});
