import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { conferirRespostasEspecificas, versaoCatalogoMapeamento } from "@/data/mapeamentoAmbiente";
import { MAX_FOTOS } from "@/lib/evidenciasFotograficas";
import { podeUsarAbrangenciaGlobalTeste } from "@/data/abrangenciaGlobalTeste";
import { erroParticipantes } from "@/lib/participantesAtividade";

const tipoSchema = z.enum([
  "incubadora",
  "aceleradora",
  "parque_tecnologico",
  "hub_inovacao",
  "nit",
  "outro",
]);

function isJson(value: unknown): value is Json {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  if (typeof value === "object") return Object.values(value).every(isJson);
  return false;
}

const respostasSchema = z.custom<Json>(isJson);
const EMAIL_CONECTOR_TESTE_GLOBAL = "conector.caminhosdainovacao@gmail.com";

/** Confirma que a sessão pertence a um Conector ativo e obtém seu Núcleo. */
async function consultarPerfilConector(context: { userId: string; supabase: any }) {
  const [role, perfil] = await Promise.all([
    context.supabase.from("user_roles").select("role").eq("user_id", context.userId).maybeSingle(),
    context.supabase.from("perfis").select("ativo,nucleo_id").eq("user_id", context.userId).maybeSingle(),
  ]);
  if (role.error || perfil.error || role.data?.role !== "CONECTOR" || perfil.data?.ativo !== true) {
    throw new Error("Seu perfil não está autorizado para o Mapeamento de Ambientes.");
  }
  return {
    nucleoId: perfil.data.nucleo_id as string | null,
    role: role.data.role,
    ativo: perfil.data.ativo === true,
  };
}

/** Resolve o escopo global apenas para operações que dependem da abrangência territorial. */
async function consultarEscopoGlobal(context: { userId: string; supabase: any }) {
  const perfil = await consultarPerfilConector(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: autorizacao, error } = await (supabaseAdmin as any)
    .from("conectores_autorizados")
    .select("role,ativo,global_test_scope")
    .eq("claimed_by", context.userId)
    .eq("email", EMAIL_CONECTOR_TESTE_GLOBAL)
    .eq("role", "CONECTOR")
    .eq("ativo", true)
    .maybeSingle();
  if (error && ["PGRST204", "PGRST205", "42703"].includes(error.code ?? "")) {
    return { global: false, nucleoId: perfil.nucleoId };
  }
  if (error) throw new Error("Não foi possível verificar o escopo do perfil.");
  return {
    global: podeUsarAbrangenciaGlobalTeste({
      papelSessao: perfil.role,
      perfilAtivo: perfil.ativo,
      autorizacaoEncontrada: Boolean(autorizacao),
      papelAutorizado: autorizacao?.role,
      autorizacaoAtiva: autorizacao?.ativo === true,
      abrangenciaGlobalTeste: autorizacao?.global_test_scope === true,
    }),
    nucleoId: perfil.nucleoId,
  };
}

export const consultarAcessoMapeamento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const escopo = await consultarEscopoGlobal(context);
    // A conta de teste tem atuação sem Núcleo: não consulta nem recebe o diretório territorial.
    return { global: escopo.global, nucleos: [] as { id: string; nome: string }[] };
  });

export const listarMeusMapeamentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await consultarPerfilConector(context);

    let consulta = context.supabase
      .from("mapeamentos_ambientes")
      .select(
        "id,nome,municipio,tipo,status,versao_atual,possivel_duplicado,possivel_duplicado_de,updated_at,submitted_at,approved_at,evidencias_ids,conector_id,conector_participante_id,participantes_adicionais_ids,forma_realizacao,participantes_identificacao",
      );
    consulta = consulta.or(`conector_id.eq.${context.userId},and(conector_participante_id.eq.${context.userId},status.neq.rascunho),and(participantes_adicionais_ids.cs.{${context.userId}},status.neq.rascunho)`);
    const mapeamentos = await consulta.order("updated_at", { ascending: false });

    if (mapeamentos.error) {
      const codigos = [mapeamentos.error.code];
      if (codigos.some((codigo) => codigo === "PGRST205" || codigo === "PGRST204" || codigo === "42P01" || codigo === "42703")) {
        console.warn("[mapeamento-ambiente]", { etapa: "listar", codigos });
      }
      throw new Error("Não foi possível carregar seus envios. Tente novamente.");
    }

    return {
      mapeamentos: (mapeamentos.data ?? []).map((item) => ({
        ...item,
        proprio: item.conector_id === context.userId,
        globalProjection: false,
        nucleo_nome: null,
      })),
      globalProjection: false,
    };
  });

export const obterMeuMapeamento = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const escopo = await consultarEscopoGlobal(context);
    if (!escopo.global && !escopo.nucleoId) throw new Error("Este perfil não possui Núcleo Territorial vinculado.");
    let consulta = context.supabase
      .from("mapeamentos_ambientes")
      .select("id,nome,municipio,tipo,status,versao_atual,evidencias_ids,conector_id,conector_participante_id,participantes_adicionais_ids,forma_realizacao,participantes_identificacao")
      .eq("id", data.id);
    if (escopo.global) {
      consulta = consulta.eq("conector_id", context.userId);
    } else {
      consulta = consulta.or(`conector_id.eq.${context.userId},and(conector_participante_id.eq.${context.userId},status.neq.rascunho),and(participantes_adicionais_ids.cs.{${context.userId}},status.neq.rascunho)`);
    }
    const { data: mapeamento, error } = await consulta.maybeSingle();

    if (error || !mapeamento) throw new Error("O mapeamento solicitado não foi encontrado.");

    const { data: resposta, error: respostaError } = await context.supabase
      .from("respostas_mapeamento_ambiente")
      .select("respostas,versao")
      .eq("mapeamento_id", mapeamento.id)
      .eq("versao", mapeamento.versao_atual)
      .maybeSingle();

    if (respostaError) throw new Error("Não foi possível carregar as respostas salvas.");

    const { data: revisoes, error: revisaoError } = await context.supabase
      .from("revisoes_mapeamento_ambiente")
      .select("decisao,comentario,created_at")
      .eq("mapeamento_id", mapeamento.id)
      .order("created_at", { ascending: false });

    if (revisaoError) throw new Error("Não foi possível carregar o histórico de revisão.");

    return { mapeamento, respostas: resposta?.respostas ?? {}, revisoes: revisoes ?? [] };
  });

export const salvarMapeamentoAmbiente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        id: z.string().uuid().nullable(),
        nome: z.string().max(200).nullable(),
        municipio: z.string().max(100).nullable(),
        tipo: tipoSchema.nullable(),
          respostas: z.object({
            identificacao: z.record(z.string()),
            especificas: z.record(respostasSchema),
            observacoes: z.string().max(10000).refine((valor) => valor.trim().length > 0, "Preencha Observações Finais (Caderno de Campo)."),
          }),
        enviar: z.boolean(),
        evidenciasIds: z.array(z.string().uuid()).min(1, "Anexe pelo menos uma evidência fotográfica.").max(MAX_FOTOS),
        formaRealizacao: z.enum(["individual", "dupla"]),
        participantesIds: z.array(z.string().uuid()).max(4).default([]),
        chaveCadastro: z.string().uuid(),
        chaveOperacao: z.string().uuid(),
        nucleoId: z.string().max(60).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const escopo = await consultarEscopoGlobal(context);
    const nucleoId = escopo.global ? null : escopo.nucleoId;
    if (!escopo.global && !nucleoId) throw new Error("Este perfil não possui Núcleo Territorial vinculado.");
    if (escopo.global && (data.nucleoId != null || data.formaRealizacao === "dupla" || data.participantesIds.length)) {
      throw new Error("A conta de teste pode registrar ambientes somente individualmente.");
    }
    if (data.enviar && !data.evidenciasIds.length) throw new Error("Inclua pelo menos uma foto para enviar.");
    const problemaParticipacao = erroParticipantes({ forma: data.formaRealizacao, participantesIds: data.participantesIds }, context.userId);
    if (problemaParticipacao) throw new Error(problemaParticipacao);
    const { respostas, erros } = conferirRespostasEspecificas(
      data.tipo, data.respostas.especificas, data.enviar,
    );
    if (Object.keys(erros).length) throw new Error("Confira as respostas do tipo de ambiente selecionado.");
    const identificacao = { ...data.respostas.identificacao };
    if (data.tipo !== "outro") delete identificacao["tipoOutro"];
    const rpc = escopo.global ? "salvar_mapeamento_ambiente_teste_sem_nucleo" : "salvar_mapeamento_ambiente";
    const args = {
      p_id: data.id,
      p_nome: data.nome,
      p_municipio: data.municipio,
      p_tipo: data.tipo,
      p_respostas: {
        identificacao,
        especificas: respostas,
        observacoes: data.respostas.observacoes,
        versaoCatalogo: versaoCatalogoMapeamento,
      },
      p_enviar: data.enviar,
      p_evidencias: data.evidenciasIds,
      p_forma: data.formaRealizacao,
      ...(escopo.global ? { p_participante: null } : { p_participantes: data.participantesIds }),
      p_chave_cadastro: data.chaveCadastro,
      p_chave_operacao: data.chaveOperacao,
    };
    const { data: id, error } = await context.supabase.rpc(rpc as never, args as never);

    if (error || !id) {
      console.warn("[mapeamento-ambiente]", { etapa: "salvar", codigo: error?.code });
      if (["PGRST202", "42883", "42P01", "42703"].includes(error?.code ?? "")) {
        throw new Error("O envio do mapeamento ainda não está disponível neste ambiente. Seus dados foram mantidos.");
      }
      if (error?.code === "PT409") {
        throw new Error("Este cadastro já foi enviado. Consulte a situação em Meus envios.");
      }
      if (error?.code === "PT403" || error?.code === "42501") {
        throw new Error("Seu perfil não pode enviar este cadastro. Confira se você é o responsável e possui um Núcleo Territorial ativo.");
      }
      if (error?.code === "P0001" && /fotos|evidências/i.test(error.message)) {
        throw new Error("Confira a quantidade, as fontes e a disponibilidade das fotos antes de tentar novamente.");
      }
      const mensagensParticipantes = [
        "Adicione ao menos um outro Conector à atividade.",
        "Uma atividade pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.",
        "Selecione cada Conector uma única vez.",
        "Quem cadastra a atividade já participa dela. Selecione apenas os outros Conectores.",
        "Um dos participantes selecionados não está disponível.",
      ];
      if (error?.code === "P0001") {
        const mensagem = mensagensParticipantes.find((item) => error.message.includes(item));
        if (mensagem) throw new Error(mensagem);
      }
      throw new Error("Não foi possível salvar o mapeamento. Seus dados foram mantidos. Tente novamente.");
    }
    return { id };
  });
