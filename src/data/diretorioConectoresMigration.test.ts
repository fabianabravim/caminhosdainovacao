import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261209000100_reparar_diretorio_conectores.sql"), "utf8");

describe("migration de reparo do diretório de Conectores", () => {
  it("repõe as duas RPCs esperadas pela interface com execução restrita a authenticated", () => {
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.diretorio_participantes_atividade()");
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.listar_conectores_responsaveis_ouvir()");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.diretorio_participantes_atividade() TO authenticated");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.listar_conectores_responsaveis_ouvir() TO authenticated");
  });

  it("preserva os filtros de Conectores ativos, autorizados e com Núcleo", () => {
    expect(migration).toContain("a.claimed_by = p.user_id");
    expect(migration).toContain("a.role = 'CONECTOR'");
    expect(migration).toContain("a.ativo");
    expect(migration).toContain("p.ativo AND NOT p.demonstrativo AND p.nucleo_id IS NOT NULL");
    expect(migration).toContain("NOTIFY pgrst, 'reload schema'");
  });

  it("não altera tabelas nem permissões de tabela", () => {
    expect(migration).not.toMatch(/\b(INSERT|UPDATE|DELETE|ALTER TABLE|DROP TABLE|CREATE TABLE)\b/i);
    expect(migration).not.toMatch(/GRANT\s+(SELECT|INSERT|UPDATE|DELETE)\s+ON\s+TABLE/i);
  });
});
