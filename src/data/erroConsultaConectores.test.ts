import { describe, expect, it } from "vitest";
import { diagnosticoSeguroConsultaConectores } from "@/data/erroConsultaConectores";

describe("diagnosticoSeguroConsultaConectores", () => {
  it("mantém o código e a mensagem técnica útil do Supabase", () => {
    expect(diagnosticoSeguroConsultaConectores({
      code: "PGRST202",
      message: "Could not find the function public.diretorio_participantes_atividade without parameters in the schema cache",
    })).toEqual({
      codigo: "PGRST202",
      mensagem: "Could not find the function public.diretorio_participantes_atividade without parameters in the schema cache",
    });
  });

  it("redige credenciais, e-mails, UUIDs e URLs", () => {
    const resultado = diagnosticoSeguroConsultaConectores({
      code: "42501",
      message: "Bearer abc eyJhbGci.eyJzdWI.signature conta@exemplo.test 123e4567-e89b-12d3-a456-426614174000 https://projeto.supabase.co/rest/v1",
    });
    expect(resultado.codigo).toBe("42501");
    expect(resultado.mensagem).not.toContain("conta@exemplo.test");
    expect(resultado.mensagem).not.toContain("123e4567-e89b-12d3-a456-426614174000");
    expect(resultado.mensagem).not.toContain("https://");
    expect(resultado.mensagem).not.toContain("eyJhbGci");
  });
});
