import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { camposIdentificacaoGestores, camposIdentificacaoComunsOuvir, blocosGestoresPublicos, camposIdentificacaoSetorProdutivo, blocosSetorProdutivo } from "@/data/instrumentosOuvir";
import { blocosInstituicoesPesquisa, camposIdentificacaoInstituicoes } from "@/data/instrumentoInstituicoes";
import { blocosInovadores, camposIdentificacaoInovadores } from "@/data/instrumentoInovadores";
import { municipioPertenceAoNucleo } from "@/data/municipiosNucleo";
import { municipiosES } from "@/lib/municipiosES";
import { idsParticipantesOuvir, validarDisponibilidadeResponsaveisOuvir, validarResponsaveisOuvir, type ConectorResponsavelOuvir } from "@/data/participantesOuvir";
import { diagnosticoSeguroConsultaConectores } from "@/data/erroConsultaConectores";

const instrumentoSchema = z.enum(["gestores_publicos", "setor_produtivo", "instituicoes_pesquisa_inovacao", "inovadores"]);
const participacaoOuvirSchema = z.object({
  entrevista_id: z.string().uuid(),
  instrumento: instrumentoSchema,
  autor_nome: z.string(),
  situacao: z.enum(["pendente_validacao", "aprovada"]),
  pontos: z.union([z.literal(0), z.literal(100)]),
  data: z.string().datetime({ offset: true }),
});
const identificacaoSchema = z.record(z.any()).superRefine((identificacao, contexto) => {
  for (const [campo, valor] of Object.entries(identificacao)) {
    if (campo === "participantes_ids") {
      if (!Array.isArray(valor) || valor.some((id) => typeof id !== "string")) {
        contexto.addIssue({ code: z.ZodIssueCode.custom, path: [campo], message: "Um dos Conectores selecionados não está ativo e autorizado." });
      }
    } else if (typeof valor !== "string" || valor.length > 4000) {
      contexto.addIssue({ code: z.ZodIssueCode.custom, path: [campo], message: "Os dados de identificação da entrevista são inválidos." });
    }
  }
});
const respostasSchema = z.record(z.string().max(12000));
const cadernoSchema = z.string().max(20000);
const conectorResponsavelSchema = z.object({
  id: z.string().uuid(), nome: z.string(), nucleo: z.string(),
  tipo: z.enum(["perfil", "autorizacao"]),
});

type Client = SupabaseClient;
type EntrevistaRow = {
  id: string; conector_id: string; nucleo_id: string | null; instrumento: string;
  status: "rascunho" | "pendente_validacao" | "ajustes_solicitados" | "aprovada";
  versao_atual: number; criado_em: string; atualizado_em: string;
};
type RespostaRow = {
  id: string; entrevista_id: string; versao: number; versao_instrumento: string;
  identificacao: Record<string, string>; respostas: Record<string, string>;
  caderno_campo: string; status: EntrevistaRow["status"]; enviado_em: string | null; criado_em: string;
};
type AvaliacaoRow = {
  id: string; entrevista_id: string; resposta_id: string; avaliador_id: string;
  avaliador_nome: string; decisao: "aprovada" | "ajustes_solicitados"; justificativa: string; avaliado_em: string;
};

function diagnosticoConsulta(etapa: string, error: { code?: string; message?: string }, autenticado: boolean): Error {
  const codigo = typeof error.code === "string" && /^[A-Z0-9]{3,12}$/.test(error.code) ? error.code : undefined;
  const mensagem = (error.message || "Erro sem mensagem fornecida pelo Supabase.")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redigido]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[token redigido]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redigido]")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "[id redigido]")
    .replace(/https?:\/\/[^\s"']+/gi, "[url redigida]")
    .replace(/[\r\n\t]/g, " ")
    .slice(0, 400);
  console.error("[OUVIR] Falha ao consultar entrevistas", { etapa, codigo: codigo ?? null, contextoAutenticado: autenticado });
  return new Error(`[OUVIR:${etapa}]${codigo ? ` code=${codigo}` : ""} message=${mensagem}`);
}

async function carregarDiretorioResponsaveis(client: Client): Promise<ConectorResponsavelOuvir[]> {
  const { data, error } = await client.rpc("listar_conectores_responsaveis_ouvir" as never);
  if (error) console.error("[OUVIR] Falha ao consultar diretório de Conectores", diagnosticoSeguroConsultaConectores(error));
  if (error) throw new Error("Não foi possível consultar os Conectores autorizados para OUVIR.");
  const resultado = z.array(conectorResponsavelSchema).safeParse(data);
  if (!resultado.success) throw new Error("O diretório de Conectores retornou dados inválidos.");
  return resultado.data;
}

async function validarResponsaveisEntrevista(
  client: Client,
  identificacao: Record<string, unknown>,
  userId: string,
) {
  const idsRaw = Object.prototype.hasOwnProperty.call(identificacao, "participantes_ids")
    ? identificacao["participantes_ids"]
    : idsParticipantesOuvir(identificacao, userId);
  const idsParse = z.array(z.string()).safeParse(idsRaw);
  const ids = idsParse.success ? idsParse.data : [];
  const erroForma = validarResponsaveisOuvir(identificacao as Record<string, string>, userId, ids);
  if (erroForma) throw new Error(erroForma);
  if (identificacao["forma_realizacao"] === "individual") return;
  const idsUuid = z.array(z.string().uuid()).max(4).safeParse(idsRaw);
  if (!idsUuid.success) throw new Error("Um dos Conectores selecionados não está ativo e autorizado.");
  const diretorio = await carregarDiretorioResponsaveis(client);
  const idsAtivos = new Set(diretorio.filter(({ tipo, id }) => tipo === "perfil" && id !== userId).map(({ id }) => id));
  const erroDisponibilidade = validarDisponibilidadeResponsaveisOuvir(identificacao as Record<string, string>, idsAtivos, userId, ids);
  if (erroDisponibilidade) throw new Error(erroDisponibilidade);
}

export type EntrevistaOuvir = EntrevistaRow & {
  resposta: RespostaRow;
  historicoRespostas: RespostaRow[];
  avaliacoes: AvaliacaoRow[];
};

export type ParticipacaoOuvir = z.infer<typeof participacaoOuvirSchema>;

const evidenciaEntrevistaOuvirSchema = z.object({
  id: z.string().uuid(),
  caminho: z.string().min(1),
  fonte: z.string(),
});
export type EvidenciaEntrevistaOuvir = z.infer<typeof evidenciaEntrevistaOuvirSchema> & { url: string };

export const listarEvidenciasEntrevistaOuvir = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ entrevistaId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<EvidenciaEntrevistaOuvir[]> => {
    const client = context.supabase as Client;
    const { data: linhas, error } = await client.rpc("listar_evidencias_entrevista_ouvir" as never, {
      p_entrevista_id: data.entrevistaId,
    } as never);
    if (error) throw new Error(error.message || "Não foi possível carregar as evidências fotográficas da entrevista.");
    const parse = z.array(evidenciaEntrevistaOuvirSchema).safeParse(linhas);
    if (!parse.success) throw new Error("A lista de evidências da entrevista retornou dados inválidos.");
    if (!parse.data.length) return [];
    const { data: assinadas, error: erroUrl } = await client.storage.from("evidencias-fotograficas")
      .createSignedUrls(parse.data.map(({ caminho }) => caminho), 300);
    if (erroUrl) throw new Error("Não foi possível abrir as evidências fotográficas da entrevista.");
    return parse.data.map((evidencia) => {
      const url = assinadas.find((item) => item.path === evidencia.caminho)?.signedUrl;
      if (!url) throw new Error("Uma ou mais evidências fotográficas não puderam ser abertas.");
      return { ...evidencia, url };
    });
  });

export const vincularEvidenciasEntrevistaOuvir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({
    entrevistaId: z.string().uuid(),
    evidencias: z.array(z.string().uuid()).max(10),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: quantidade, error } = await (context.supabase as Client).rpc("vincular_evidencias_entrevista_ouvir" as never, {
      p_entrevista_id: data.entrevistaId,
      p_evidencias: data.evidencias,
    } as never);
    if (error) throw new Error(error.message || "Não foi possível salvar as evidências fotográficas da entrevista.");
    if (typeof quantidade !== "number" || !Number.isInteger(quantidade)) {
      throw new Error("O vínculo das evidências da entrevista retornou uma quantidade inválida.");
    }
    return quantidade;
  });

export const listarResponsaveisEntrevistaOuvir = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => carregarDiretorioResponsaveis(context.supabase as Client));

async function carregarEntrevistas(client: Client, status: string | undefined, autenticado: boolean): Promise<EntrevistaOuvir[]> {
  let query = client.from("entrevistas_ouvir").select("*").order("atualizado_em", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data: entrevistas, error } = await query;
  if (error) throw diagnosticoConsulta("entrevistas_ouvir", error, autenticado);
  if (!entrevistas?.length) return [];

  const ids = entrevistas.map((item) => item.id);
  const [respostas, avaliacoes] = await Promise.all([
    client.from("respostas_entrevista_ouvir").select("*").in("entrevista_id", ids).order("versao", { ascending: false }),
    client.from("avaliacoes_entrevista_ouvir").select("*").in("entrevista_id", ids).order("avaliado_em", { ascending: false }),
  ]);
  if (respostas.error) throw diagnosticoConsulta("respostas_entrevista_ouvir", respostas.error, autenticado);
  if (avaliacoes.error) throw diagnosticoConsulta("avaliacoes_entrevista_ouvir", avaliacoes.error, autenticado);
  return entrevistas.flatMap((entrevista) => {
    const historicoRespostas = (respostas.data as unknown as RespostaRow[]).filter((item) => item.entrevista_id === entrevista.id);
    const resposta = historicoRespostas.find((item) => item.versao === entrevista.versao_atual);
    if (!resposta) return [];
    return [{
      ...(entrevista as unknown as EntrevistaRow), resposta, historicoRespostas,
      avaliacoes: (avaliacoes.data as unknown as AvaliacaoRow[]).filter((item) => item.entrevista_id === entrevista.id),
    }];
  });
}

export const listarEntrevistasOuvir = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => carregarEntrevistas(context.supabase as Client, undefined, Boolean(context.userId)));

export const listarMinhasParticipacoesOuvir = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ParticipacaoOuvir[]> => {
    const { data, error } = await (context.supabase as Client).rpc("listar_minhas_participacoes_ouvir" as never);
    if (error) throw new Error("Não foi possível carregar suas participações do OUVIR.");
    const resultado = z.array(participacaoOuvirSchema).safeParse(data);
    if (!resultado.success) throw new Error("Não foi possível carregar suas participações do OUVIR.");
    return resultado.data;
  });

export const listarPendentesOuvir = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => carregarEntrevistas(context.supabase as Client, "pendente_validacao", Boolean(context.userId)));

export const salvarRascunhoOuvir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({
    entrevistaId: z.string().uuid().nullable(),
    instrumento: instrumentoSchema,
    nucleoId: z.string().max(60).nullable(),
    identificacao: identificacaoSchema,
    respostas: respostasSchema,
    cadernoCampo: cadernoSchema,
    versaoInstrumento: z.string().min(1).max(20),
  }).parse(input))
  .handler(async ({ data, context }) => {
    if (!(["gestores_publicos", "setor_produtivo", "instituicoes_pesquisa_inovacao", "inovadores"] as string[]).includes(data.instrumento)) throw new Error("Este instrumento ainda não está disponível para preenchimento.");
    if (!data.nucleoId && data.identificacao["forma_realizacao"] !== "individual") {
      throw new Error("A conta de teste deve preencher entrevistas individualmente.");
    }
    await validarResponsaveisEntrevista(context.supabase as Client, data.identificacao, context.userId);
    const campoMunicipio = data.instrumento === "setor_produtivo" ? "municipio_sede" : "municipio";
    const municipio = data.identificacao[campoMunicipio]?.trim() ?? "";
    const municipioValido = !data.nucleoId || data.instrumento === "instituicoes_pesquisa_inovacao"
      ? municipiosES.some(({ nome }) => nome === municipio)
      : municipioPertenceAoNucleo(municipio, data.nucleoId);
    if (municipio && !municipioValido) {
      let municipioLegadoPreservado = false;
      if (data.entrevistaId) {
        const client = context.supabase as Client;
        const { data: entrevistaAtual } = await client.from("entrevistas_ouvir")
          .select("id,instrumento,nucleo_id,versao_atual,status")
          .eq("id", data.entrevistaId)
          .maybeSingle();
        if (entrevistaAtual && entrevistaAtual.instrumento === data.instrumento && entrevistaAtual.nucleo_id === data.nucleoId && ["rascunho", "ajustes_solicitados"].includes(entrevistaAtual.status)) {
          const { data: respostaAtual } = await client.from("respostas_entrevista_ouvir")
            .select("identificacao")
            .eq("entrevista_id", data.entrevistaId)
            .eq("versao", entrevistaAtual.versao_atual)
            .maybeSingle();
          const identificacaoAtual = respostaAtual?.identificacao as Record<string, string> | undefined;
          municipioLegadoPreservado = identificacaoAtual?.[campoMunicipio] === municipio;
        }
      }
      if (!municipioLegadoPreservado) throw new Error("O município selecionado não pertence ao Núcleo Territorial informado.");
    }
    if (!data.nucleoId) {
      throw new Error("O salvamento de entrevistas OUVIR sem Núcleo ainda não está disponível neste ambiente. Nenhuma alteração foi enviada.");
    }
    const { data: resultado, error } = await context.supabase.rpc("salvar_rascunho_entrevista_ouvir" as never, {
      p_entrevista_id: data.entrevistaId,
      p_instrumento: data.instrumento,
      p_nucleo_id: data.nucleoId,
      p_identificacao: data.identificacao,
      p_respostas: data.respostas,
      p_caderno_campo: data.cadernoCampo,
      p_versao_instrumento: data.versaoInstrumento,
    } as never);
    if (error) throw new Error(error.message || "Não foi possível salvar o rascunho.");
    const retorno = (resultado as unknown as { entrevista_id: string; versao: number }[] | null)?.[0];
    if (!retorno) throw new Error("O salvamento não retornou o identificador da entrevista.");
    return retorno;
  });

export const enviarEntrevistaOuvir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ entrevistaId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const client = context.supabase as Client;
    const entrevista = await client.from("entrevistas_ouvir")
      .select("id,instrumento,nucleo_id,versao_atual")
      .eq("id", data.entrevistaId)
      .eq("conector_id", context.userId)
      .maybeSingle();
    const respostas = entrevista.data
      ? await client.from("respostas_entrevista_ouvir").select("identificacao,respostas")
        .eq("entrevista_id", data.entrevistaId)
        .eq("versao", entrevista.data.versao_atual)
        .maybeSingle()
      : { data: null, error: null };
    if (entrevista.error || !entrevista.data || respostas.error || !respostas.data) throw new Error("Não foi possível carregar o rascunho para envio.");
    const instrumento = entrevista.data.instrumento;
    if (!(["gestores_publicos", "setor_produtivo", "instituicoes_pesquisa_inovacao", "inovadores"] as string[]).includes(instrumento)) throw new Error("Este instrumento ainda não está disponível para preenchimento.");
    const metadata = respostas.data.identificacao as Record<string, string>;
    const answers = respostas.data.respostas as Record<string, string>;
    await validarResponsaveisEntrevista(client, respostas.data.identificacao as Record<string, unknown>, context.userId);
    const campoMunicipio = instrumento === "setor_produtivo" ? "municipio_sede" : "municipio";
    const municipio = metadata[campoMunicipio] ?? "";
    const municipioValido = entrevista.data.nucleo_id === null || instrumento === "instituicoes_pesquisa_inovacao"
      ? municipiosES.some(({ nome }) => nome === municipio)
      : municipioPertenceAoNucleo(municipio, entrevista.data.nucleo_id);
    if (!municipioValido) {
      throw new Error("Selecione um município vinculado ao Núcleo Territorial desta entrevista.");
    }
    const camposIdentificacao: { id: string }[] = instrumento === "gestores_publicos"
      ? [...camposIdentificacaoComunsOuvir, ...camposIdentificacaoGestores]
      : instrumento === "setor_produtivo"
        ? [...camposIdentificacaoSetorProdutivo, { id: "forma_aplicacao" }, { id: "forma_realizacao" }]
        : instrumento === "instituicoes_pesquisa_inovacao"
          ? [...camposIdentificacaoInstituicoes.filter(({ obrigatorio }) => obrigatorio !== false), { id: "forma_aplicacao" }, { id: "forma_realizacao" }, ...camposIdentificacaoComunsOuvir.filter(({ id }) => id !== "forma_realizacao")]
          : [...camposIdentificacaoInovadores, { id: "forma_aplicacao" }, { id: "forma_realizacao" }, { id: "pre_entrevista" }, { id: "complementacao_posterior" }, { id: "consentimento_verbal" }, { id: "consentimento_gravacao" }, { id: "consentimento_fotografia" }];
    const blocos = instrumento === "gestores_publicos" ? blocosGestoresPublicos
      : instrumento === "setor_produtivo" ? blocosSetorProdutivo
        : instrumento === "instituicoes_pesquisa_inovacao" ? blocosInstituicoesPesquisa : blocosInovadores;
    const faltantes = camposIdentificacao.filter(({ id }) => id !== "in_q5_apoio_negado" && id !== "in_q13_indicacoes" && !String(metadata[id] ?? "").trim());
    const faltamPerguntas = blocos.flatMap(({ perguntas }) => perguntas).filter(({ id }) => id !== "in_q5_apoio_negado" && id !== "in_q13_indicacoes" && !String(answers[id] ?? "").trim());
    if (metadata["forma_aplicacao"] && !["presencial", "telefone", "videochamada"].includes(metadata["forma_aplicacao"])) {
      throw new Error("Selecione uma forma de aplicação válida.");
    }
    if (!["individual", "dupla"].includes(metadata["forma_realizacao"] ?? "")) {
      throw new Error("Selecione a forma de realização da entrevista: Individual ou Com outros Conectores.");
    }
    if (faltantes.length || faltamPerguntas.length || !String(metadata["forma_aplicacao"] ?? "").trim()) {
      throw new Error("Preencha todos os campos obrigatórios antes de enviar.");
    }
    if (instrumento === "setor_produtivo" && !/^\d+$/.test(metadata["associados_aproximado"] ?? "")) {
      throw new Error("Informe o número aproximado de associados ou empresas representadas.");
    }
    if (instrumento === "instituicoes_pesquisa_inovacao" && metadata["cursos_cti_aproximado"] && !/^\d+$/.test(metadata["cursos_cti_aproximado"])) {
      throw new Error("Informe um número aproximado válido de cursos, programas ou linhas de pesquisa.");
    }
    if (instrumento === "inovadores" && !/^\d{4}$/.test(metadata["ano_inicio"] ?? "")) {
      throw new Error("Informe o ano de início da iniciativa com quatro dígitos.");
    }
    if (metadata["consentimento_verbal"] !== "sim") throw new Error("Registre o consentimento verbal da pessoa entrevistada antes de enviar.");
    if (!["sim", "nao"].includes(metadata["pre_entrevista"] ?? "") || !["sim", "nao"].includes(metadata["complementacao_posterior"] ?? "")) {
      throw new Error("Informe se houve pré-entrevista e se as respostas foram complementadas posteriormente.");
    }
    if (metadata["complementacao_posterior"] === "sim" && (!metadata["detalhes_complementacao"]?.trim() || !metadata["data_complementacao"]?.trim() || !metadata["meio_complementacao"]?.trim())) {
      throw new Error("Registre a resposta complementada, a data e o meio de complementação posterior.");
    }
    const { error } = await client.rpc("enviar_entrevista_ouvir" as never, { p_entrevista_id: data.entrevistaId } as never);
    if (error) throw new Error(error.message || "Não foi possível enviar a entrevista.");
    return { ok: true };
  });

export const avaliarEntrevistaOuvir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({
    entrevistaId: z.string().uuid(),
    decisao: z.enum(["aprovada", "ajustes_solicitados"]),
    justificativa: z.string().max(12000),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("avaliar_entrevista_ouvir" as never, {
      p_entrevista_id: data.entrevistaId,
      p_decisao: data.decisao,
      p_justificativa: data.justificativa,
    } as never);
    if (error) throw new Error(error.message || "Não foi possível registrar a avaliação.");
    return { ok: true };
  });

export const obterUrlTermoConsentimentoOuvir = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ entrevistaId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const client = context.supabase as Client;
    const { data: resposta, error } = await client.from("respostas_entrevista_ouvir")
      .select("identificacao")
      .eq("entrevista_id", data.entrevistaId)
      .order("versao", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !resposta) throw new Error("Não foi possível localizar o termo de consentimento.");
    const identificacao = resposta.identificacao as Record<string, string>;
    const path = identificacao["termo_consentimento_path"];
    if (!path) throw new Error("Esta entrevista não tem termo de consentimento anexado.");
    const { data: signed, error: signedError } = await client.storage.from("ouvir-documentos").createSignedUrl(path, 60);
    if (signedError || !signed?.signedUrl) throw new Error("Não foi possível abrir o termo de consentimento.");
    return { url: signed.signedUrl, nome: identificacao["termo_consentimento_nome"] ?? "termo-consentimento.pdf" };
  });
