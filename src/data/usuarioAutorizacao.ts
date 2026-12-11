export type PapelUsuario = "CONECTOR" | "COORDENACAO" | "ADMINISTRADOR";

export const EMAIL_CONECTOR_TESTE = "conector.caminhosdainovacao@gmail.com";

export function correspondeEmailConectorTeste(email: unknown): email is string {
  return typeof email === "string" && email.trim().toLowerCase() === EMAIL_CONECTOR_TESTE;
}

export function autorizacaoCorrespondeIdentidadeTeste({
  emailAutorizacao,
  emailAuth,
  claimedBy,
  authUserId,
}: {
  emailAutorizacao: unknown;
  emailAuth: unknown;
  claimedBy: string | null;
  authUserId: string;
}) {
  return correspondeEmailConectorTeste(emailAutorizacao)
    && correspondeEmailConectorTeste(emailAuth)
    && (!claimedBy || claimedBy === authUserId);
}

export function podeAdministrarUsuarios(papeis: readonly string[], perfilAtivo: boolean) {
  return perfilAtivo && papeis.includes("ADMINISTRADOR");
}

export function validarNucleoUsuario(
  papel: PapelUsuario,
  nucleoId: string | null,
  abrangenciaGlobalTeste: boolean,
) {
  if (abrangenciaGlobalTeste && papel !== "CONECTOR") {
    return "A abrangência global está disponível somente para Conectores.";
  }
  if (abrangenciaGlobalTeste && nucleoId) {
    return "O CONECTOR global de teste deve ficar sem Núcleo fixo.";
  }
  if (papel === "CONECTOR" && !nucleoId && !abrangenciaGlobalTeste) {
    return "Selecione um Núcleo para Conectores comuns ou habilite a abrangência global de teste.";
  }
  return null;
}
