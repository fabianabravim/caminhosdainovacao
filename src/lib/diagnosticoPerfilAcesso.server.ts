import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  consultarResultado,
  montarDiagnosticoPerfilAcesso,
  naoConsultada,
  podeAcessarDiagnosticoPerfilAcesso,
  registrarFalhaDiagnostico,
} from "@/lib/diagnosticoPerfilAcesso";

export { registrarFalhaDiagnostico } from "@/lib/diagnosticoPerfilAcesso";

export async function verificarPermissaoDiagnostico(
  sessionClient: SupabaseClient<Database>,
  userIdFromVerifiedClaims: string,
) {
  try {
    const [papel, perfil] = await Promise.all([
      sessionClient.from("user_roles").select("role").eq("user_id", userIdFromVerifiedClaims),
      sessionClient.from("perfis").select("ativo").eq("user_id", userIdFromVerifiedClaims).maybeSingle(),
    ]);
    if (papel.error || perfil.error) {
      registrarFalhaDiagnostico("verificar_permissao", papel.error ?? perfil.error);
      throw new Error("Não foi possível verificar a permissão para abrir o diagnóstico.");
    }
    return podeAcessarDiagnosticoPerfilAcesso(papel.data?.map(({ role }) => role), perfil.data?.ativo === true);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Não foi possível verificar")) throw error;
    registrarFalhaDiagnostico("verificar_permissao", error);
    throw new Error("Não foi possível verificar a permissão para abrir o diagnóstico.");
  }
}

export async function consultarDiagnosticoDaSessao(
  sessionClient: SupabaseClient<Database>,
  userIdFromVerifiedClaims: string,
  authorizedReadClient?: SupabaseClient<Database>,
) {
  let authData: Awaited<ReturnType<typeof sessionClient.auth.getUser>>["data"];
  let authError: Awaited<ReturnType<typeof sessionClient.auth.getUser>>["error"];
  try {
    ({ data: authData, error: authError } = await sessionClient.auth.getUser());
  } catch (error) {
    registrarFalhaDiagnostico("validar_sessao", error);
    throw new Error("Não foi possível validar a sessão autenticada.");
  }
  const user = authData.user;
  if (authError || !user || user.id !== userIdFromVerifiedClaims) {
    if (authError) registrarFalhaDiagnostico("validar_sessao", authError);
    throw new Error("Não foi possível validar a sessão autenticada.");
  }

  const [papel, perfil] = await Promise.all([
    consultarResultado<{ role: string }>(
      () => sessionClient.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
      "consultar_papel",
    ),
    consultarResultado<{ ativo: boolean; nucleo_id: string | null }>(
      () => sessionClient.from("perfis").select("ativo,nucleo_id").eq("user_id", user.id).maybeSingle(),
      "consultar_perfil",
    ),
  ]);

  let autorizacao = naoConsultada<{
    role: string;
    nucleo_id: string | null;
    claimed_by_corresponde: boolean | null;
  }>();

  if (user.email) {
    const emailAutenticado = user.email.trim().toLowerCase();
    const adminClient = authorizedReadClient ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    autorizacao = await consultarResultado<{
      role: string;
      nucleo_id: string | null;
      claimed_by_corresponde: boolean | null;
    }>(async () => {
      const { data, error } = await adminClient
        .from("conectores_autorizados")
        .select("role,nucleo_id,claimed_by")
        .eq("email", emailAutenticado)
        .maybeSingle();
      if (error) return { data: null, error };
      return {
        data: data
          ? {
              role: data.role,
              nucleo_id: data.nucleo_id,
              claimed_by_corresponde: data.claimed_by === user.id ? true : data.claimed_by ? false : null,
            }
          : null,
        error: null,
      };
    }, "consultar_autorizacao");
  }

  return montarDiagnosticoPerfilAcesso(papel, perfil, autorizacao);
}
