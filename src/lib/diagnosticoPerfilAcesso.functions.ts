import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Returns diagnostics only for the account verified by this request's Supabase session. */
export const obterDiagnosticoPerfilAcesso = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const diagnosticoServer = await import("@/lib/diagnosticoPerfilAcesso.server");
    try {
      const autorizado = await diagnosticoServer.verificarPermissaoDiagnostico(
        context.supabase,
        context.userId,
      );
      if (!autorizado) throw new Error("Acesso restrito à Administração e à Coordenação.");
      return await diagnosticoServer.consultarDiagnosticoDaSessao(context.supabase, context.userId);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Acesso restrito")) throw error;
      diagnosticoServer.registrarFalhaDiagnostico("executar_diagnostico", error);
      throw new Error("Não foi possível executar o diagnóstico. Consulte o log técnico do servidor.");
    }
  });
