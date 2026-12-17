import { correspondeEmailConectorTeste } from "@/data/usuarioAutorizacao";

export type AutorizacaoEscopoRegistro = {
  claimed_by: string | null;
  email: string;
  demonstrativo: boolean;
  global_test_scope: boolean;
};

export function identificarConectoresExcluidos(autorizacoes: readonly AutorizacaoEscopoRegistro[]) {
  const idsTeste = new Set<string>();
  const idsDemonstrativos = new Set<string>();
  for (const autorizacao of autorizacoes) {
    const id = autorizacao.claimed_by;
    if (!id) continue;
    if (autorizacao.global_test_scope || correspondeEmailConectorTeste(autorizacao.email)) idsTeste.add(id);
    if (autorizacao.demonstrativo) idsDemonstrativos.add(id);
  }
  return {
    idsTeste,
    idsDemonstrativos,
    idsExcluidos: new Set([...idsTeste, ...idsDemonstrativos]),
  };
}
