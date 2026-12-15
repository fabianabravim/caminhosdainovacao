export type RegistroCoordenacao = {
  id: string;
  nucleoId: string | null;
  conectorId: string;
  tipo: "atividade" | "ambiente" | "suporte" | "ouvir";
  titulo: string;
  status: string;
  criadoEm: string;
};

export type NucleoCoordenacao = { id: string; nome: string };
export type ConectorCoordenacao = {
  id: string;
  nome: string;
  nucleoId: string | null;
  ativo: boolean;
};

type EntradaBase = { id: string; conector_id: string; nucleo_id: string | null; status: string; is_test?: boolean; demonstrativo?: boolean };
type Entradas = {
  nucleos: NucleoCoordenacao[];
  conectores: ConectorCoordenacao[];
  atividades: (EntradaBase & { titulo: string; created_at: string; conector_participante_id?: string | null })[];
  ambientes: (EntradaBase & { nome: string | null; created_at: string })[];
  suportes: (EntradaBase & { tipo: string | null; criado_em: string })[];
  ouvir: (EntradaBase & { instrumento: string; criado_em: string })[];
  pontuacoes: { user_id: string; nucleo_id: string; pontos: number; created_at: string }[];
  idsTeste: Set<string>;
  idsDemonstrativos: Set<string>;
  agora?: Date;
};

/** Consolida cada registro uma vez por tabela; participação em dupla não duplica a produção territorial. */
export function consolidarPainelCoordenacao(dados: Entradas) {
  const conectores = [...new Map(dados.conectores
    .filter(({ id }) => !dados.idsTeste.has(id) && !dados.idsDemonstrativos.has(id))
    .map((conector) => [conector.id, conector] as const)).values()];
  const idsOficiais = new Set(conectores.map(({ id }) => id));
  const registrosBrutos: RegistroCoordenacao[] = [
    ...dados.atividades.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "atividade" as const, titulo: r.titulo, status: r.status, criadoEm: r.created_at })),
    ...dados.ambientes.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "ambiente" as const, titulo: r.nome ?? "Ambiente sem título", status: r.status, criadoEm: r.created_at })),
    ...dados.suportes.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "suporte" as const, titulo: r.tipo ?? "Mapeamento de suporte", status: r.status, criadoEm: r.criado_em })),
    ...dados.ouvir.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "ouvir" as const, titulo: r.instrumento, status: r.status, criadoEm: r.criado_em })),
  ];
  const registros = [...new Map(registrosBrutos.map((registro) => [`${registro.tipo}:${registro.id}`, registro] as const)).values()]
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

  const pontosValidos = dados.pontuacoes.filter((p) => idsOficiais.has(p.user_id) && !dados.idsTeste.has(p.user_id) && !dados.idsDemonstrativos.has(p.user_id));
  const pontosPorConector = somaPor(pontosValidos, (p) => p.user_id);
  const pontosPorNucleo = somaPor(pontosValidos, (p) => p.nucleo_id);
  const ultimos12Meses = Array.from({ length: 12 }, (_, indice) => {
    const data = new Date(dados.agora ?? new Date());
    data.setDate(1);
    data.setHours(0, 0, 0, 0);
    data.setMonth(data.getMonth() - (11 - indice));
    const chave = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
    return { mes: chave, registros: registros.filter((r) => r.criadoEm.slice(0, 7) === chave).length };
  });

  const porNucleo = dados.nucleos.map((nucleo) => {
    const itens = registros.filter((r) => r.nucleoId === nucleo.id);
    return {
      ...nucleo,
      conectoresAtivos: conectores.filter((c) => c.ativo && c.nucleoId === nucleo.id).length,
      registros: itens.length,
      pendentes: itens.filter((r) => statusPendente(r.status)).length,
      aprovados: itens.filter((r) => r.status === "aprovada" || r.status === "aprovado").length,
      pontuacaoOficial: pontosPorNucleo[nucleo.id] ?? 0,
      ultimaMovimentacao: itens[0]?.criadoEm ?? null,
    };
  });
  const porConector = conectores.map((conector) => {
    const itens = registros.filter((r) => r.conectorId === conector.id);
    const participacoesDupla = new Set(dados.atividades.filter((a) => oficial(a, idsOficiais) && a.conector_participante_id === conector.id).map((a) => a.id)).size;
    return {
      ...conector,
      registrosRealizados: itens.length,
      participacoesEmDupla: participacoesDupla,
      pontuacaoOficial: pontosPorConector[conector.id] ?? 0,
      ultimaMovimentacao: itens[0]?.criadoEm ?? null,
    };
  });

  const totalPorStatus = (status: string) => registros.filter((r) => r.status === status).length;
  return {
    totalNucleos: dados.nucleos.length,
    nucleosComMovimento: porNucleo.filter((n) => n.registros > 0).length,
    totalConectores: conectores.length,
    conectoresAtivos: conectores.filter((c) => c.ativo).length,
    registros: registros.length,
    atividades: registros.filter((r) => r.tipo === "atividade").length,
    ambientes: registros.filter((r) => r.tipo === "ambiente").length,
    suportes: registros.filter((r) => r.tipo === "suporte").length,
    ouvir: registros.filter((r) => r.tipo === "ouvir").length,
    aguardandoAnalise: registros.filter((r) => statusPendente(r.status)).length,
    emRevisao: totalPorStatus("ajustes_solicitados"),
    aprovados: registros.filter((r) => r.status === "aprovada" || r.status === "aprovado").length,
    pontuacaoOficial: pontosValidos.reduce((total, p) => total + p.pontos, 0),
    ultimaAtualizacao: registros[0]?.criadoEm ?? null,
    ultimos12Meses,
    porNucleo,
    porConector,
    registrosRecentes: registros,
  };
}

function oficial(registro: EntradaBase, idsOficiais: Set<string>) {
  return idsOficiais.has(registro.conector_id) && registro.is_test !== true && registro.demonstrativo !== true;
}
function statusPendente(status: string) {
  return status === "em_validacao" || status === "enviada" || status === "pendente_validacao";
}
function somaPor<T extends { pontos: number }>(itens: T[], chave: (item: T) => string) {
  return itens.reduce<Record<string, number>>((acc, item) => {
    const id = chave(item);
    acc[id] = (acc[id] ?? 0) + item.pontos;
    return acc;
  }, {});
}
