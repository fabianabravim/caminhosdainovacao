import { movimentoDaMissao, nomeMovimento, type MovimentoId } from "@/data/movimentos";
import { missoesExibidasConector } from "@/data/missoes.apresentacao";

export type JornadaAprovacao = MovimentoId | "sem-jornada";
export type TipoRegistroAprovacao = "ambiente" | "suporte" | "ouvir" | "atividade";
export type OpcaoTipoAprovacao = (typeof missoesExibidasConector)[number] & { valor: string };
export type RegistroAprovacao = {
  id: string;
  tipo: TipoRegistroAprovacao;
  missaoId?: string | null;
  titulo: string;
  status: string;
  nucleoId: string | null;
  conectorId: string;
  enviadoEm: string;
  formaRealizacao?: "individual" | "dupla" | null;
  participantesIdentificacao?: unknown;
  jornada: JornadaAprovacao;
};

export const jornadasAprovacao: readonly { id: JornadaAprovacao | "todas"; nome: string; descricao: string }[] = [
  { id: "todas", nome: "Todas", descricao: "Registros aguardando análise nas jornadas da ROTA." },
  { id: "reconhecer", nome: "Reconhecer", descricao: "Mapeamentos que identificam ambientes e instrumentos de suporte do território." },
  { id: "ouvir", nome: "Ouvir", descricao: "Entrevistas dos quatro instrumentos de escuta territorial." },
  { id: "traduzir", nome: "Traduzir", descricao: "Mapeamentos de oportunidades e lacunas do território." },
  { id: "articular", nome: "Articular", descricao: "Atividades de articulação registradas na plataforma." },
  { id: "sem-jornada", nome: "Sem jornada definida", descricao: "Atividades sem missão conhecida na tabela oficial de movimentos." },
];

/** Os nomes e movimentos das opções vêm do catálogo que também alimenta a Jornada do Conector. */
export const opcoesTipoAprovacao: readonly OpcaoTipoAprovacao[] = missoesExibidasConector.map((missao) => ({
  ...missao,
  valor: `${missao.fonte}:${missao.instrumento ?? missao.missaoId}`,
}));

/** Cinco abas em três colunas no mobile; desktop conserva a linha única. */
export const classesAbasCentral = "h-auto min-h-11 w-full grid grid-cols-3 justify-items-stretch gap-1 md:inline-flex md:w-auto md:flex-nowrap md:justify-start";

export function valorTipoAprovacaoDoRegistro(registro: Omit<RegistroAprovacao, "jornada"> | RegistroAprovacao) {
  if (registro.tipo === "ambiente") return opcoesTipoAprovacao.find(({ fonte }) => fonte === "ambientes")?.valor;
  if (registro.tipo === "suporte") return opcoesTipoAprovacao.find(({ fonte }) => fonte === "suportes")?.valor;
  if (registro.tipo === "ouvir") return opcoesTipoAprovacao.find(({ fonte, instrumento }) => fonte === "ouvir" && instrumento === registro.titulo)?.valor;
  return opcoesTipoAprovacao.find(({ fonte, missaoId }) => fonte === "atividades" && missaoId === registro.missaoId)?.valor;
}

export function rotuloOpcaoTipoAprovacao(opcao: OpcaoTipoAprovacao, contagem?: number) {
  return contagem === undefined ? opcao.titulo : `${opcao.titulo} (${contagem})`;
}

export function contarRegistrosDoTipoAprovacao(registros: readonly RegistroAprovacao[], opcao: OpcaoTipoAprovacao) {
  return registros.filter((registro) => valorTipoAprovacaoDoRegistro(registro) === opcao.valor).length;
}

export function mensagemVaziaTipoAprovacao(opcao: OpcaoTipoAprovacao) {
  if (opcao.fonte === "ouvir") return `Nenhuma entrevista de ${opcao.titulo} aguardando análise.`;
  if (opcao.fonte === "atividades" && opcao.movimento === "articular") return `Nenhum registro de ${opcao.titulo} aguardando análise.`;
  return `Nenhum ${opcao.titulo} aguardando análise.`;
}

export function ehPendenteAprovacao(status: string) {
  return ["em_validacao", "pendente_validacao", "enviada", "enviado", "em_analise", "em_avaliacao"].includes(status);
}

export function classificarRegistroAprovacao(registro: Omit<RegistroAprovacao, "jornada">): RegistroAprovacao {
  const jornada: JornadaAprovacao = registro.tipo === "ambiente" || registro.tipo === "suporte"
    ? "reconhecer"
    : registro.tipo === "ouvir"
      ? "ouvir"
      : registro.missaoId ? movimentoDaMissao(registro.missaoId) ?? "sem-jornada" : "sem-jornada";
  return { ...registro, jornada };
}

export function contarPorJornada(registros: readonly RegistroAprovacao[]) {
  return Object.fromEntries(jornadasAprovacao.map(({ id }) => [
    id,
    id === "todas" ? registros.length : registros.filter((registro) => registro.jornada === id).length,
  ])) as Record<JornadaAprovacao | "todas", number>;
}

export function nomeJornadaAprovacao(jornada: JornadaAprovacao) {
  return jornada === "sem-jornada" ? "Sem jornada definida" : nomeMovimento[jornada];
}

export function apresentacaoSituacaoAprovacao(status: string) {
  if (status === "ajustes_solicitados") return { rotulo: "Ajustes solicitados", estilo: "ajustes" as const };
  if (["aprovada", "aprovado"].includes(status)) return { rotulo: "Aprovado", estilo: "aprovado" as const };
  if (ehPendenteAprovacao(status)) return { rotulo: "Em validação", estilo: "pendente" as const };
  return { rotulo: "Aguardando análise", estilo: "pendente" as const };
}

export function diasDesdeEnvio(enviadoEm: string, agora = new Date()) {
  const data = new Date(enviadoEm);
  if (Number.isNaN(data.getTime())) return null;
  return Math.max(0, Math.floor((agora.getTime() - data.getTime()) / 86_400_000));
}

export function ordenarPorEnvioMaisAntigo<T extends { enviadoEm: string }>(registros: readonly T[]) {
  return [...registros].sort((a, b) => a.enviadoEm.localeCompare(b.enviadoEm));
}

export function rotuloTipoRegistroAprovacao(registro: RegistroAprovacao) {
  const opcao = opcoesTipoAprovacao.find((item) => registro.tipo === "ambiente" ? item.fonte === "ambientes"
    : registro.tipo === "suporte" ? item.fonte === "suportes"
      : registro.tipo === "ouvir" ? item.fonte === "ouvir" && item.instrumento === registro.titulo
        : item.fonte === "atividades" && item.missaoId === registro.missaoId);
  return opcao?.titulo ?? (registro.tipo === "atividade" ? "Atividade" : registro.tipo === "ouvir" ? "Entrevista" : "Registro");
}

export function tituloRegistroAprovacao(registro: RegistroAprovacao) {
  if (registro.tipo === "ouvir") return `Entrevista · ${rotuloTipoRegistroAprovacao(registro)}`;
  if (registro.tipo === "atividade" && rotuloTipoRegistroAprovacao(registro) === "Atividade") return "Atividade · Missão anterior";
  return registro.titulo;
}
