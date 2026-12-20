import { calcularMissoes, somarPontuacao } from "@/data/pontuacao";
import { calcularProgressoPorMovimento, movimentoDaMissao, nomeMovimento, ordemMovimentos, type MovimentoId } from "@/data/movimentos";
import { idsParticipantesOuvir } from "@/data/participantesOuvir";

export type RegistroCoordenacao = {
  id: string;
  nucleoId: string | null;
  conectorId: string;
  tipo: "atividade" | "ambiente" | "suporte" | "ouvir";
  missaoId?: string | null;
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

type EntradaBase = { id: string; conector_id: string; nucleo_id: string | null; status: string; demonstrativo?: boolean };
type Entradas = {
  nucleos: NucleoCoordenacao[];
  conectores: ConectorCoordenacao[];
  atividades: (EntradaBase & { titulo: string; created_at: string; missao_id?: string | null; conector_participante_id?: string | null; participantes_adicionais_ids?: string[] | null; forma_realizacao?: "individual" | "dupla" | null; participantes_identificacao?: unknown })[];
  ambientes: (EntradaBase & { nome: string | null; created_at: string; conector_participante_id?: string | null; participantes_adicionais_ids?: string[] | null })[];
  suportes: (EntradaBase & { tipo: string | null; criado_em: string; conector_participante_id?: string | null; participantes_adicionais_ids?: string[] | null })[];
  ouvir: (EntradaBase & { instrumento: string; criado_em: string; identificacao?: unknown })[];
  idsTeste: Set<string>;
  idsDemonstrativos: Set<string>;
  agora?: Date;
};

type FonteProgresso = "atividades" | "ambientes" | "suportes" | "ouvir";
type RegistroProgresso = {
  id: string;
  missaoId: string | null;
  fonte: FonteProgresso;
  instrumento?: string;
  statusValidacao: "aprovado" | "em_validacao" | "ajustes_solicitados" | "desconhecido";
};

function statusDeProgresso(status: string): RegistroProgresso["statusValidacao"] | null {
  if (status === "aprovado" || status === "aprovada") return "aprovado";
  if (status === "ajustes_solicitados") return "ajustes_solicitados";
  if (["em_validacao", "enviada", "enviado", "pendente_validacao", "em_analise", "em_avaliacao"].includes(status)) return "em_validacao";
  if (status === "rascunho") return null;
  return "desconhecido";
}

function progressoMissoes(registros: readonly RegistroProgresso[], creditosOuvir: readonly RegistroProgresso[] = []) {
  const porId = new Map<string, RegistroProgresso>();
  for (const registro of registros) {
    const anterior = porId.get(registro.id);
    if (!anterior || (registro.statusValidacao === "aprovado" && anterior.statusValidacao !== "aprovado")) porId.set(registro.id, registro);
  }
  const unicos = [...porId.values()];
  const contribuicoesOficiais = unicos.flatMap((registro) => registro.missaoId && registro.statusValidacao !== "desconhecido"
    ? [{ id: registro.id, missaoId: registro.missaoId, statusValidacao: registro.statusValidacao, pontuavel: registro.fonte === "ouvir" || registro.missaoId !== "exp-escuta" }]
    : []);
  const missoesExibicao = calcularMissoes(contribuicoesOficiais);
  // Entrevistas permanecem como um registro oficial do autor; esta lista separada
  // distribui apenas os pontos de XP aos participantes informados pelo snapshot.
  const contribuicoesPontuacao = [
    ...unicos.filter((registro) => registro.fonte !== "ouvir").flatMap((registro) => registro.missaoId && registro.statusValidacao !== "desconhecido"
      ? [{ id: registro.id, missaoId: registro.missaoId, statusValidacao: registro.statusValidacao, pontuavel: registro.missaoId !== "exp-escuta" }]
      : []),
    ...creditosOuvir.filter((registro) => registro.missaoId && registro.statusValidacao === "aprovado")
      .map((registro) => ({ id: registro.id, missaoId: registro.missaoId!, statusValidacao: "aprovado" as const, pontuavel: true })),
  ];
  const missaoComPontos = new Map(calcularMissoes(contribuicoesPontuacao).map((missao) => [missao.id, missao]));
  const missoes = missoesExibicao.map((missao) => ({
    ...missao,
    registrosPontuaveis: missaoComPontos.get(missao.id)?.registrosPontuaveis ?? 0,
  }));
  return {
    missoes,
    movimentos: calcularProgressoPorMovimento(missoes),
    registros: unicos,
    pontuacao: somarPontuacao(missoes),
  };
}

/** Consolida cada registro uma vez por tabela; participação em dupla não duplica a produção territorial. */
export function consolidarPainelCoordenacao(dados: Entradas) {
  const conectores = [...new Map(dados.conectores
    .filter(({ id }) => !dados.idsTeste.has(id) && !dados.idsDemonstrativos.has(id))
    .map((conector) => [conector.id, conector] as const)).values()];
  const idsOficiais = new Set(conectores.map(({ id }) => id));
  const nucleoAtualPorConector = new Map(conectores.map(({ id, nucleoId }) => [id, nucleoId] as const));
  const participantesUnicos = (entrevista: Entradas["ouvir"][number]) => {
    const ids = idsParticipantesOuvir(entrevista.identificacao);
    return [...new Set(ids.length ? ids : [entrevista.conector_id])].filter((id) => idsOficiais.has(id));
  };
  const participantesAtividade = (registro: { conector_id: string; conector_participante_id?: string | null; participantes_adicionais_ids?: string[] | null }) =>
    [...new Set([registro.conector_id, registro.conector_participante_id, ...(registro.participantes_adicionais_ids ?? [])].filter((id): id is string => typeof id === "string" && idsOficiais.has(id)))];
  const creditosOuvirPorConector = (conectorId: string) => dados.ouvir
    .filter((entrevista) => oficial(entrevista, idsOficiais) && ["aprovada", "aprovado"].includes(entrevista.status) && participantesUnicos(entrevista).includes(conectorId))
    .map((entrevista) => ({ id: `ouvir:${entrevista.id}:${conectorId}`, missaoId: "exp-escuta", fonte: "ouvir" as const, instrumento: entrevista.instrumento, statusValidacao: "aprovado" as const }));
  const creditosOuvirPorNucleo = (nucleoId: string) => dados.ouvir
    .filter((entrevista) => oficial(entrevista, idsOficiais) && ["aprovada", "aprovado"].includes(entrevista.status) && participantesUnicos(entrevista).some((id) => nucleoAtualPorConector.get(id) === nucleoId))
    .flatMap((entrevista) => participantesUnicos(entrevista)
      .filter((id) => nucleoAtualPorConector.get(id) === nucleoId)
      .map((id) => ({ id: `ouvir:${entrevista.id}:${id}`, missaoId: "exp-escuta", fonte: "ouvir" as const, instrumento: entrevista.instrumento, statusValidacao: "aprovado" as const })));
  const registrosBrutos: RegistroCoordenacao[] = [
    ...dados.atividades.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "atividade" as const, missaoId: r.missao_id ?? null, titulo: r.titulo, status: r.status, criadoEm: r.created_at })),
    ...dados.ambientes.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "ambiente" as const, titulo: r.nome ?? "Ambiente sem título", status: r.status, criadoEm: r.created_at })),
    ...dados.suportes.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "suporte" as const, titulo: r.tipo ?? "Mapeamento de suporte", status: r.status, criadoEm: r.criado_em })),
    ...dados.ouvir.filter((r) => oficial(r, idsOficiais)).map((r) => ({ id: r.id, nucleoId: r.nucleo_id, conectorId: r.conector_id, tipo: "ouvir" as const, titulo: r.instrumento, status: r.status, criadoEm: r.criado_em })),
  ];
  const registros = [...new Map(registrosBrutos.map((registro) => [`${registro.tipo}:${registro.id}`, registro] as const)).values()]
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

  const idsJornada = [...ordemMovimentos, "sem-jornada"] as const;
  const producaoPorJornada = idsJornada.map((id) => ({
    id,
    nome: id === "sem-jornada" ? "Sem jornada definida" : nomeMovimento[id as MovimentoId],
    total: 0,
    aguardandoAnalise: 0,
    aprovados: 0,
    composicao: { atividade: 0, ambiente: 0, suporte: 0, ouvir: 0 },
  }));
  const jornadaPorId = new Map(producaoPorJornada.map((jornada) => [jornada.id, jornada]));
  for (const registro of registros) {
    const jornada = registro.tipo === "atividade"
      ? (registro.missaoId ? movimentoDaMissao(registro.missaoId) : undefined) ?? "sem-jornada"
      : registro.tipo === "ambiente" || registro.tipo === "suporte" ? "reconhecer" : "ouvir";
    const resumo = jornadaPorId.get(jornada);
    if (!resumo) continue;
    resumo.total += 1;
    resumo.composicao[registro.tipo] += 1;
    if (statusPendente(registro.status)) resumo.aguardandoAnalise += 1;
    if (registro.status === "aprovada" || registro.status === "aprovado") resumo.aprovados += 1;
  }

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
      pontuacaoOficial: 0,
      ultimaMovimentacao: itens[0]?.criadoEm ?? null,
    };
  });
  const porConector = conectores.map((conector) => {
    const itens = registros.filter((r) => r.conectorId === conector.id);
    const participacoesDupla = new Set(dados.atividades.filter((a) => oficial(a, idsOficiais) && participantesAtividade(a).includes(conector.id) && a.conector_id !== conector.id).map((a) => a.id)).size;
    return {
      ...conector,
      registrosRealizados: itens.length,
      participacoesEmDupla: participacoesDupla,
      pontuacaoOficial: 0,
      ultimaMovimentacao: itens[0]?.criadoEm ?? null,
    };
  });

  // Metadados agregados apenas; respostas e conteúdo de formulários não são consultados.
  const progressoPorConector = conectores.map((conector) => {
    const contribuicoes: RegistroProgresso[] = [];
    const adicionar = (id: string, missaoId: string | null | undefined, status: string, fonte: FonteProgresso, instrumento?: string) => {
      const normalizado = statusDeProgresso(status);
      if (normalizado) contribuicoes.push({ id, missaoId: missaoId ?? null, fonte, ...(instrumento ? { instrumento } : {}), statusValidacao: normalizado });
    };
    for (const atividade of dados.atividades) {
      if (oficial(atividade, idsOficiais) && participantesAtividade(atividade).includes(conector.id)) {
        adicionar(`atividade:${atividade.id}:${conector.id}`, atividade.missao_id, atividade.status, "atividades");
      }
    }
    for (const registro of dados.ambientes) if (oficial(registro, idsOficiais) && participantesAtividade(registro).includes(conector.id)) adicionar(`ambiente:${registro.id}:${conector.id}`, "exp-ambiente", registro.status, "ambientes");
    for (const registro of dados.suportes) if (oficial(registro, idsOficiais) && participantesAtividade(registro).includes(conector.id)) adicionar(`suporte:${registro.id}:${conector.id}`, "rec-mapeamento-suporte", registro.status, "suportes");
    for (const registro of dados.ouvir) if (oficial(registro, idsOficiais) && registro.conector_id === conector.id) adicionar(`ouvir:${registro.id}`, "exp-escuta", registro.status, "ouvir", registro.instrumento);
    return { id: conector.id, ...progressoMissoes(contribuicoes, creditosOuvirPorConector(conector.id)) };
  });
  const progressoPorNucleo = dados.nucleos.map((nucleo) => {
    const contribuicoes: RegistroProgresso[] = [];
    const adicionar = (id: string, missaoId: string | null | undefined, status: string, fonte: FonteProgresso, instrumento?: string) => {
      const normalizado = statusDeProgresso(status);
      if (normalizado) contribuicoes.push({ id, missaoId: missaoId ?? null, fonte, ...(instrumento ? { instrumento } : {}), statusValidacao: normalizado });
    };
    for (const atividade of dados.atividades) if (oficial(atividade, idsOficiais)) for (const participanteId of participantesAtividade(atividade).filter((id) => nucleoAtualPorConector.get(id) === nucleo.id)) adicionar(`atividade:${atividade.id}:${participanteId}`, atividade.missao_id, atividade.status, "atividades");
    for (const registro of dados.ambientes) if (oficial(registro, idsOficiais)) for (const participanteId of participantesAtividade(registro).filter((id) => nucleoAtualPorConector.get(id) === nucleo.id)) adicionar(`ambiente:${registro.id}:${participanteId}`, "exp-ambiente", registro.status, "ambientes");
    for (const registro of dados.suportes) if (oficial(registro, idsOficiais)) for (const participanteId of participantesAtividade(registro).filter((id) => nucleoAtualPorConector.get(id) === nucleo.id)) adicionar(`suporte:${registro.id}:${participanteId}`, "rec-mapeamento-suporte", registro.status, "suportes");
    for (const registro of dados.ouvir) if (oficial(registro, idsOficiais) && registro.nucleo_id === nucleo.id) adicionar(`ouvir:${registro.id}`, "exp-escuta", registro.status, "ouvir", registro.instrumento);
    return { id: nucleo.id, ...progressoMissoes(contribuicoes, creditosOuvirPorNucleo(nucleo.id)) };
  });

  const pontosCalculadosPorConector = new Map(progressoPorConector.map(({ id, pontuacao }) => [id, pontuacao]));
  const pontosCalculadosPorNucleo = new Map(progressoPorNucleo.map(({ id, pontuacao }) => [id, pontuacao]));

  const totalPorStatus = (status: string) => registros.filter((r) => r.status === status).length;
  const atividadesPendentes = dados.atividades
    .filter((atividade) => oficial(atividade, idsOficiais) && statusPendente(atividade.status))
    .map((atividade) => ({
      id: atividade.id,
      conector_id: atividade.conector_id,
      nucleo_id: atividade.nucleo_id,
      missao_id: atividade.missao_id ?? null,
      titulo: atividade.titulo,
      status: atividade.status,
      created_at: atividade.created_at,
      ...(atividade.forma_realizacao !== undefined ? { forma_realizacao: atividade.forma_realizacao } : {}),
      ...(atividade.participantes_identificacao !== undefined ? { participantes_identificacao: atividade.participantes_identificacao } : {}),
    }));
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
    pontuacaoOficial: progressoPorNucleo.reduce((total, nucleo) => total + nucleo.pontuacao, 0),
    ultimaAtualizacao: registros[0]?.criadoEm ?? null,
    ultimos12Meses,
    porNucleo: porNucleo.map((nucleo) => ({ ...nucleo, pontuacaoOficial: pontosCalculadosPorNucleo.get(nucleo.id) ?? 0 })),
    porConector: porConector.map((conector) => ({ ...conector, pontuacaoOficial: pontosCalculadosPorConector.get(conector.id) ?? 0 })),
    producaoPorJornada,
    progressoPorNucleo,
    progressoPorConector,
    registrosRecentes: registros,
    atividadesPendentes,
  };
}

function oficial(registro: EntradaBase, idsOficiais: Set<string>) {
  return idsOficiais.has(registro.conector_id) && registro.demonstrativo !== true;
}
function statusPendente(status: string) {
  return status === "em_validacao" || status === "enviada" || status === "pendente_validacao";
}
