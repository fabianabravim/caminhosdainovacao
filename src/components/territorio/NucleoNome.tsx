import { nomeNucleoExibicao } from "@/data/nucleos";

export function NucleoNome({
  nucleoId,
  nomeBanco,
  semVinculo = "Atuação transversal",
}: {
  nucleoId: string;
  nomeBanco?: string | null | undefined;
  semVinculo?: string;
}) {
  return <>{nucleoId ? `Núcleo ${nomeNucleoExibicao(nucleoId, nomeBanco)}` : semVinculo}</>;
}
