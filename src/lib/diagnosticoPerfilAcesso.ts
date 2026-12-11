export type EstadoConsulta = "consultada" | "erro" | "nao_consultada";
export type SituacaoDiagnostico =
  | "Consistente"
  | "Inconsistência identificada"
  | "Dados incompletos"
  | "Não foi possível verificar";
export type CausaDiagnostico =
  | "papel_incorreto"
  | "perfil_inexistente_ou_inativo"
  | "nucleo_nao_vinculado"
  | "nucleo_autorizacao_ausente"
  | "nucleos_divergentes"
  | "autorizacao_inexistente"
  | "papeis_divergentes"
  | "vinculo_claimed_by_divergente"
  | "vinculo_claimed_by_ausente"
  | "falha_de_consulta"
  | "nenhuma_inconsistencia";

export type ResultadoConsulta<T> = {
  estado: EstadoConsulta;
  encontrado: boolean;
  valor: T | null;
  codigo?: string;
  mensagem?: string;
};

export type DiagnosticoPerfilAcesso = {
  verificadoEm: string;
  sessao: { valida: boolean };
  papel: ResultadoConsulta<{ role: string }>;
  perfil: ResultadoConsulta<{ ativo: boolean; nucleo_id: string | null }>;
  autorizacao: ResultadoConsulta<{
    role: string;
    nucleo_id: string | null;
    claimed_by_corresponde: boolean | null;
  }>;
  situacao: SituacaoDiagnostico;
  causas: CausaDiagnostico[];
  conclusao: string;
};

export function podeAcessarDiagnosticoPerfilAcesso(papel: string | readonly string[] | null | undefined, perfilAtivo: boolean) {
  const papeis = Array.isArray(papel) ? papel : [papel];
  return perfilAtivo && papeis.some((item) => item === "ADMINISTRADOR" || item === "COORDENACAO");
}

type ErroSupabase = { code?: unknown; message?: unknown };
type ConsultaSupabase<T> = { data: T | null; error: ErroSupabase | null };

function mensagemSegura(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value
    .replace(/\bBearer\s+\S+/gi, "Bearer [redigido]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[token redigido]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redigido]")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "[id redigido]")
    .replace(/https?:\/\/[^\s"']+/gi, "[url redigida]")
    .replace(/[\r\n\t]/g, " ")
    .slice(0, 300);
}

function erroDaConsulta(error: ErroSupabase): Pick<ResultadoConsulta<never>, "codigo" | "mensagem"> {
  const codigo = typeof error.code === "string" && /^[A-Z0-9]{3,12}$/.test(error.code)
    ? error.code
    : undefined;
  const mensagem = mensagemSegura(error.message);
  return { ...(codigo ? { codigo } : {}), ...(mensagem ? { mensagem } : {}) };
}

export async function consultarResultado<T>(
  consulta: () => PromiseLike<ConsultaSupabase<T>>,
  etapa = "consulta",
): Promise<ResultadoConsulta<T>> {
  try {
    const { data, error } = await consulta();
    if (error) {
      registrarFalhaDiagnostico(etapa, error);
      return { estado: "erro", encontrado: false, valor: null, ...erroDaConsulta(error) };
    }
    return { estado: "consultada", encontrado: data !== null, valor: data };
  } catch (error) {
    registrarFalhaDiagnostico(etapa, error);
    const mensagem = error instanceof Error ? mensagemSegura(error.message) : undefined;
    return {
      estado: "erro",
      encontrado: false,
      valor: null,
      ...(mensagem ? { mensagem } : {}),
    };
  }
}

export function registrarFalhaDiagnostico(etapa: string, error: unknown) {
  const details = typeof error === "object" && error !== null
    ? error as { code?: unknown; status?: unknown; name?: unknown }
    : {};
  const codigo = typeof details.code === "string" && /^[A-Z0-9]{3,12}$/.test(details.code)
    ? details.code
    : undefined;
  const httpStatus = typeof details.status === "number" && Number.isInteger(details.status)
    ? details.status
    : undefined;
  const nomeErro = typeof details.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(details.name)
    ? details.name
    : undefined;
  console.warn("[diagnostico-perfil-acesso] Falha segura", {
    etapa,
    ...(codigo ? { codigo } : {}),
    ...(httpStatus ? { httpStatus } : {}),
    ...(nomeErro ? { nomeErro } : {}),
  });
}

export function naoConsultada<T>(): ResultadoConsulta<T> {
  return { estado: "nao_consultada", encontrado: false, valor: null };
}

function avaliar(
  diagnostico: Omit<DiagnosticoPerfilAcesso, "situacao" | "causas" | "conclusao">,
): Pick<DiagnosticoPerfilAcesso, "situacao" | "causas" | "conclusao"> {
  if (!diagnostico.sessao.valida) {
    return {
      situacao: "Não foi possível verificar",
      causas: ["falha_de_consulta"],
      conclusao: "Não há sessão autenticada válida; nenhuma tabela foi consultada.",
    };
  }

  const consultas = [diagnostico.papel, diagnostico.perfil, diagnostico.autorizacao];
  const falhas = consultas.filter((consulta) => consulta.estado === "erro");
  const naoConsultadas = consultas.filter((consulta) => consulta.estado === "nao_consultada");
  if (falhas.length || naoConsultadas.length) {
    return {
      situacao: "Não foi possível verificar",
      causas: ["falha_de_consulta"],
      conclusao: falhas.length
        ? `Uma ou mais consultas falharam (${falhas.length}); os detalhes seguros aparecem na tabela.`
        : "Uma consulta necessária não foi executada, então os dados associados não podem ser avaliados.",
    };
  }

  const causas: CausaDiagnostico[] = [];
  const ausencias: CausaDiagnostico[] = [];
  const papel = diagnostico.papel.valor?.role;
  const perfil = diagnostico.perfil.valor;
  const autorizacao = diagnostico.autorizacao.valor;

  if (!diagnostico.papel.encontrado) ausencias.push("papel_incorreto");
  else if (papel !== "CONECTOR") causas.push("papel_incorreto");

  if (!diagnostico.perfil.encontrado) ausencias.push("perfil_inexistente_ou_inativo");
  else if (!perfil?.ativo) causas.push("perfil_inexistente_ou_inativo");
  if (diagnostico.perfil.encontrado && !perfil?.nucleo_id) ausencias.push("nucleo_nao_vinculado");

  if (!diagnostico.autorizacao.encontrado) ausencias.push("autorizacao_inexistente");
  else {
    if (diagnostico.papel.encontrado && autorizacao?.role !== papel) causas.push("papeis_divergentes");
    if (autorizacao?.claimed_by_corresponde === false) causas.push("vinculo_claimed_by_divergente");
    if (autorizacao?.claimed_by_corresponde === null) ausencias.push("vinculo_claimed_by_ausente");
    if (!autorizacao?.nucleo_id) ausencias.push("nucleo_autorizacao_ausente");
    if (perfil?.nucleo_id && autorizacao?.nucleo_id && perfil.nucleo_id !== autorizacao.nucleo_id) {
      causas.push("nucleos_divergentes");
    }
  }

  const descricoes: Record<CausaDiagnostico, string> = {
    papel_incorreto: `O papel em user_roles é ${papel ?? "ausente"}; a interface exige CONECTOR.`,
    perfil_inexistente_ou_inativo: diagnostico.perfil.encontrado ? "O perfil está inativo." : "O perfil não foi encontrado.",
    nucleo_nao_vinculado: "O perfil não possui Núcleo Territorial vinculado.",
    nucleo_autorizacao_ausente: "A autorização não possui Núcleo Territorial informado.",
    nucleos_divergentes: "O Núcleo Territorial do perfil difere do Núcleo da autorização.",
    autorizacao_inexistente: "Não foi encontrado registro de autorização associado ao e-mail da conta autenticada.",
    papeis_divergentes: `user_roles.role (${papel}) diverge do papel da autorização (${autorizacao?.role}).`,
    vinculo_claimed_by_divergente: "A autorização está reivindicada por outra conta.",
    vinculo_claimed_by_ausente: "A autorização existe, mas ainda não foi reivindicada por uma conta.",
    falha_de_consulta: "Uma ou mais consultas falharam.",
    nenhuma_inconsistencia: "Os dados da conta estão consistentes.",
  };

  if (causas.length) {
    const todas = [...new Set([...causas, ...ausencias])];
    return {
      situacao: "Inconsistência identificada",
      causas: todas,
      conclusao: todas.map((causa) => descricoes[causa]).join(" "),
    };
  }
  if (ausencias.length) {
    const unicas = [...new Set(ausencias)];
    return {
      situacao: "Dados incompletos",
      causas: unicas,
      conclusao: unicas.map((causa) => descricoes[causa]).join(" "),
    };
  }
  return {
    situacao: "Consistente",
    causas: ["nenhuma_inconsistencia"],
    conclusao: "O papel é CONECTOR, o perfil está ativo, os Núcleos correspondem e a autorização está vinculada à conta.",
  };
}

export function montarDiagnosticoPerfilAcesso(
  papel: ResultadoConsulta<{ role: string }>,
  perfil: ResultadoConsulta<{ ativo: boolean; nucleo_id: string | null }>,
  autorizacao: ResultadoConsulta<{
    role: string;
    nucleo_id: string | null;
    claimed_by_corresponde: boolean | null;
  }>,
): DiagnosticoPerfilAcesso {
  const base: Omit<DiagnosticoPerfilAcesso, "situacao" | "causas" | "conclusao"> = {
    verificadoEm: new Date().toISOString(),
    sessao: { valida: true },
    papel,
    perfil,
    autorizacao,
  };
  return { ...base, ...avaliar(base) };
}
