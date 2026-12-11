export type ConectorAutorizadoResumo = {
  nucleo_id: string | null;
  role: string;
  ativo: boolean;
};

/** Conta autorizações ativas de Conectores por Núcleo, sem depender do primeiro acesso. */
export function contarConectoresPorNucleo(registros: readonly ConectorAutorizadoResumo[]) {
  return registros.reduce<Record<string, number>>((contagens, registro) => {
    if (registro.role !== "CONECTOR" || !registro.ativo || !registro.nucleo_id) return contagens;
    contagens[registro.nucleo_id] = (contagens[registro.nucleo_id] ?? 0) + 1;
    return contagens;
  }, {});
}
