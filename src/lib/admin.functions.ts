import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { autorizacaoCorrespondeIdentidadeTeste, correspondeEmailConectorTeste, podeAdministrarUsuarios, validarNucleoUsuario } from "@/data/usuarioAutorizacao";
import { contarConectoresPorNucleo } from "@/data/conectoresPorNucleo";
import { consolidarPainelCoordenacao } from "@/data/painelCoordenacao";
import { ehPendenteAprovacao } from "@/data/centralAprovacoes.jornadas";

const papelSchema = z.enum(["CONECTOR", "COORDENACAO", "ADMINISTRADOR"]);
type Ctx = { supabase: SupabaseClient<Database>; userId: string };

function sanitizarDiagnosticoSupabase(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return value
    .replace(/\bBearer\s+\S+/gi, "Bearer [redigido]")
    .replace(/\b(?:eyJ[A-Za-z0-9_-]+\.){2}[A-Za-z0-9_-]+\b/g, "[token redigido]")
    .replace(/\b(?:sb_secret_|sb_publishable_)[A-Za-z0-9_-]+\b/g, "[chave redigida]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redigido]")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "[id redigido]")
    .replace(/https?:\/\/[^\s"']+/gi, "[url redigida]")
    .replace(/\b(password|secret|token|api[_-]?key)\s*[:=]\s*\S+/gi, "$1=[redigido]")
    .replace(/[\r\n\t]/g, " ")
    .slice(0, 400);
}

function registrarFalhaListaAmbientes(etapa: string, error: { code?: unknown; message?: unknown; hint?: unknown }) {
  const code = typeof error.code === "string" && /^[A-Z0-9]{3,12}$/.test(error.code) ? error.code : null;
  console.error("[Central de aprovações] Falha na fila de Ambientes", {
    etapa,
    code,
    message: sanitizarDiagnosticoSupabase(error.message),
    hint: sanitizarDiagnosticoSupabase(error.hint),
  });
}

function motivoAmigavelLeituraAmbientes(code: unknown) {
  if (code === "42703" || code === "PGRST204") return "Uma coluna necessária para a fila de Ambientes não está disponível nesta versão do banco.";
  if (code === "42P01" || code === "PGRST205") return "A tabela necessária para a fila de Ambientes não está disponível nesta versão do banco.";
  if (code === "42501") return "A sessão de revisão não tem leitura autorizada para essa fonte.";
  return "A consulta ao banco não foi concluída. Tente novamente em instantes.";
}

/** Confirma no servidor que quem chama é Administrador (lido da tabela de papéis, com RLS). */
async function exigirAdministrador(context: Ctx) {
  const [roles, perfil] = await Promise.all([
    context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
    context.supabase.from("perfis").select("ativo").eq("user_id", context.userId).maybeSingle(),
  ]);
  if (roles.error || perfil.error || !podeAdministrarUsuarios(
    (roles.data ?? []).map((r: { role: string }) => r.role), perfil.data?.ativo === true,
  )) {
    throw new Error("Acesso restrito à Administração.");
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function consultarPermissaoDeRevisao(context: Ctx) {
  const [papeis, perfil] = await Promise.all([
    context.supabase.from("user_roles").select("role").eq("user_id", context.userId),
    context.supabase.from("perfis").select("ativo").eq("user_id", context.userId).maybeSingle(),
  ]);
  if (papeis.error || perfil.error) throw new Error("Não foi possível verificar as permissões de revisão.");
  const ativo = perfil.data?.ativo === true;
  const coordenacao = ativo && (papeis.data ?? []).some(({ role }) => role === "COORDENACAO");
  const administrador = ativo && (papeis.data ?? []).some(({ role }) => role === "ADMINISTRADOR");
  return { podeRevisar: coordenacao || administrador, podeRevisarSuporte: coordenacao };
}

async function exigirCoordenacao(context: Ctx) {
  if (!(await consultarPermissaoDeRevisao(context)).podeRevisar) {
    throw new Error("Acesso restrito à Coordenação.");
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const souAdministrador = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    return { admin: (data ?? []).some((r) => r.role === "ADMINISTRADOR") };
  });

export const souCoordenacaoOuAdministrador = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    return consultarPermissaoDeRevisao(context);
  });

/** Leitura gerencial da operação oficial; autorização verificada no servidor antes do cliente privilegiado. */
export const obterPainelCoordenacao = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await exigirCoordenacao(context);
    const db = admin as any;
    const disponibilidadeFontes: Record<string, { disponivel: boolean; codigo?: string }> = {};
    async function listarTodos(
      tabela: string,
      colunas: string,
      cliente: any = db,
      opcional?: string,
    ) {
      const tamanhoPagina = 1000;
      async function consultar(comando: string) {
        const itens: any[] = [];
        for (let inicio = 0; ; inicio += tamanhoPagina) {
          const { data, error } = await cliente.from(tabela).select(comando).range(inicio, inicio + tamanhoPagina - 1);
          if (error) return { itens: [] as any[], error };
          itens.push(...(data ?? []));
          if (!data || data.length < tamanhoPagina) return { itens, error: null };
        }
      }
      const resultado = await consultar(colunas);
      if (resultado.error) {
        disponibilidadeFontes[opcional ?? tabela] = { disponivel: false, codigo: resultado.error.code };
        // Falha de fonte complementar não deve impedir a leitura das demais áreas.
        if (opcional) return [];
        throw new Error(`Não foi possível consultar ${tabela} para o painel da Coordenação.`);
      }
      disponibilidadeFontes[opcional ?? tabela] = { disponivel: true };
      return resultado.itens;
    }

    const [nucleos, autorizacoes, perfis, atividades, ambientes, suportes, entrevistas, revisoesAmbiente, revisoesSuporte, avaliacoesOuvir] = await Promise.all([
      listarTodos("nucleos_territoriais", "id,nome"),
      listarTodos("conectores_autorizados", "claimed_by,nome,nucleo_id,role,ativo,demonstrativo,global_test_scope,email"),
      listarTodos("perfis", "user_id,nome,nucleo_id,ativo"),
      listarTodos("atividades_conectores", "id,conector_id,conector_participante_id,nucleo_id,missao_id,titulo,status,created_at,demonstrativo"),
      listarTodos("mapeamentos_ambientes", "id,conector_id,nucleo_id,nome,status,created_at"),
      // A migration da tabela de Suporte revoga SELECT de service_role. A leitura
      // autenticada da Coordenação segue a política RLS existente, sem ampliar grants.
      listarTodos("mapeamentos_suportes", "id,conector_id,nucleo_id,tipo,status,criado_em", context.supabase, "suportes"),
      listarTodos("entrevistas_ouvir", "id,conector_id,nucleo_id,instrumento,status,criado_em"),
      listarTodos("revisoes_mapeamento_ambiente", "id,mapeamento_id,revisor_id,decisao,comentario,created_at"),
      listarTodos("revisoes_mapeamento_suporte", "suporte_id,versao,revisor_id,decisao,comentario,criada_em", context.supabase, "revisoesSuporte"),
      listarTodos("avaliacoes_entrevista_ouvir", "entrevista_id,avaliador_id,decisao,justificativa,avaliado_em"),
    ]);

    const idsTeste = new Set<string>(autorizacoes
      .filter((a: any) => a.global_test_scope || correspondeEmailConectorTeste(a.email))
      .map((a: any) => a.claimed_by).filter((id: unknown): id is string => typeof id === "string"));
    const idsDemonstrativos = new Set<string>(autorizacoes
      .filter((a: any) => a.demonstrativo === true)
      .map((a: any) => a.claimed_by)
      .filter((id: unknown): id is string => typeof id === "string"));
    const porPerfil = new Map<string, any>(perfis.map((p: any) => [p.user_id, p]));
    const conectores = autorizacoes
      .filter((a: any) => a.role === "CONECTOR" && a.claimed_by && !a.global_test_scope && !correspondeEmailConectorTeste(a.email) && !a.demonstrativo)
      .map((a: any) => {
        const perfil = porPerfil.get(a.claimed_by);
        return {
          id: a.claimed_by as string,
          nome: (perfil?.nome ?? a.nome) as string,
          nucleoId: (perfil?.nucleo_id ?? a.nucleo_id ?? null) as string | null,
          ativo: a.ativo === true && perfil?.ativo === true,
        };
      });

    const resumo = consolidarPainelCoordenacao({
      nucleos,
      conectores,
      atividades,
      ambientes,
      suportes,
      ouvir: entrevistas,
      idsTeste,
      idsDemonstrativos,
    });
    const idsConectoresOficiais = new Set(conectores.map((conector) => conector.id));
    const atividadesPendentes = atividades
      .filter((atividade: any) => idsConectoresOficiais.has(atividade.conector_id)
        && atividade.demonstrativo !== true
        && ["em_validacao", "pendente_validacao", "enviada", "enviado", "em_analise", "em_avaliacao"].includes(atividade.status))
      .map((atividade: any) => ({
        id: atividade.id,
        conector_id: atividade.conector_id,
        nucleo_id: atividade.nucleo_id,
        missao_id: atividade.missao_id,
        titulo: atividade.titulo,
        status: atividade.status,
        created_at: atividade.created_at,
      }));
    const registrosOficiais = new Map(resumo.registrosRecentes.map((r) => [`${r.tipo}:${r.id}`, r]));
    const nomes = new Map<string, string>(perfis.map((p: any) => [p.user_id, p.nome]));
    const auditoria = [
      ...revisoesAmbiente.filter((r: any) => registrosOficiais.has(`ambiente:${r.mapeamento_id}`)).map((r: any) => ({ tipo: "Ambiente", registro: registrosOficiais.get(`ambiente:${r.mapeamento_id}`)!.titulo, nucleoId: registrosOficiais.get(`ambiente:${r.mapeamento_id}`)!.nucleoId, responsavel: nomes.get(r.revisor_id) ?? "Coordenação", decisao: r.decisao, justificativa: r.comentario, data: r.created_at })),
      ...revisoesSuporte.filter((r: any) => registrosOficiais.has(`suporte:${r.suporte_id}`)).map((r: any) => ({ tipo: "Suporte", registro: registrosOficiais.get(`suporte:${r.suporte_id}`)!.titulo, nucleoId: registrosOficiais.get(`suporte:${r.suporte_id}`)!.nucleoId, responsavel: nomes.get(r.revisor_id) ?? "Coordenação", decisao: r.decisao, justificativa: r.comentario, data: r.criada_em })),
      ...avaliacoesOuvir.filter((r: any) => registrosOficiais.has(`ouvir:${r.entrevista_id}`)).map((r: any) => ({ tipo: "OUVIR", registro: registrosOficiais.get(`ouvir:${r.entrevista_id}`)!.titulo, nucleoId: registrosOficiais.get(`ouvir:${r.entrevista_id}`)!.nucleoId, responsavel: nomes.get(r.avaliador_id) ?? "Coordenação", decisao: r.decisao, justificativa: r.justificativa, data: r.avaliado_em })),
    ].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 100);
    return {
      ...resumo,
      atividadesPendentes,
      auditoria,
      disponibilidadeFontes: {
        suportes: disponibilidadeFontes["suportes"] ?? { disponivel: true },
        revisoesSuporte: disponibilidadeFontes["revisoesSuporte"] ?? { disponivel: true },
      },
      progressoDisponibilidade: {
        atividades: { disponivel: disponibilidadeFontes["atividades"]?.disponivel ?? true },
        ambientes: { disponivel: disponibilidadeFontes["ambientes"]?.disponivel ?? true },
        suportes: disponibilidadeFontes["suportes"] ?? { disponivel: true },
        ouvir: { disponivel: disponibilidadeFontes["entrevistas_ouvir"]?.disponivel ?? true },
      },
    };
  });

/** Fila independente de Atividades, reutilizando as mesmas tabelas e colunas do painel da Coordenação. */
export const listarAtividadesPendentesCentral = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await exigirCoordenacao(context);
    const [autorizacoes, atividades, nucleos, perfis] = await Promise.all([
      admin.from("conectores_autorizados").select("claimed_by,nome,nucleo_id,role,ativo,demonstrativo,global_test_scope,email"),
      admin.from("atividades_conectores").select("id,conector_id,conector_participante_id,nucleo_id,missao_id,titulo,status,created_at,demonstrativo"),
      admin.from("nucleos_territoriais").select("id,nome"),
      admin.from("perfis").select("user_id,nome,nucleo_id,ativo"),
    ]);
    if (autorizacoes.error || atividades.error) {
      throw new Error("Não foi possível carregar a fila de atividades. Tente novamente.");
    }

    const idsExcluidos = new Set((autorizacoes.data ?? [])
      .filter((autorizacao) => autorizacao.demonstrativo === true || autorizacao.global_test_scope === true || correspondeEmailConectorTeste(autorizacao.email))
      .map((autorizacao) => autorizacao.claimed_by)
      .filter((id): id is string => typeof id === "string"));
    const idsConectoresOficiais = new Set((autorizacoes.data ?? [])
      .filter((autorizacao) => autorizacao.role === "CONECTOR" && autorizacao.claimed_by && !idsExcluidos.has(autorizacao.claimed_by))
      .map((autorizacao) => autorizacao.claimed_by as string));
    const atividadesPendentes = (atividades.data ?? [])
      .filter((atividade) => idsConectoresOficiais.has(atividade.conector_id) && atividade.demonstrativo !== true && ehPendenteAprovacao(atividade.status))
      .map((atividade) => ({
        id: atividade.id,
        conector_id: atividade.conector_id,
        nucleo_id: atividade.nucleo_id,
        missao_id: atividade.missao_id,
        titulo: atividade.titulo,
        status: atividade.status,
        created_at: atividade.created_at,
      }));
    const conectores = (autorizacoes.data ?? []).filter((autorizacao) => idsConectoresOficiais.has(autorizacao.claimed_by ?? ""));
    return {
      atividadesPendentes,
      porNucleo: (nucleos.data ?? []).map((nucleo) => ({ id: nucleo.id, nome: nucleo.nome })),
      porConector: conectores.map((autorizacao) => {
        const perfil = (perfis.data ?? []).find((item) => item.user_id === autorizacao.claimed_by);
        return {
          id: autorizacao.claimed_by as string,
          nome: perfil?.nome ?? autorizacao.nome ?? "Conector",
          nucleoId: perfil?.nucleo_id ?? autorizacao.nucleo_id ?? null,
          ativo: autorizacao.ativo === true && perfil?.ativo === true,
        };
      }),
    };
  });

export const listarMapeamentosPendentes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await exigirCoordenacao(context);
    const { data: autorizacoesParaExclusao, error: erroContaTeste } = await admin.from("conectores_autorizados")
      .select("claimed_by,email,demonstrativo,global_test_scope");
    if (erroContaTeste) {
      registrarFalhaListaAmbientes("conectores_autorizados_global_test_scope", erroContaTeste);
      throw new Error("AMBIENTES_INDISPONIVEIS:Não foi possível confirmar quais Conectores devem ser excluídos da fila. Tente novamente.");
    }
    const idsExcluidos = new Set((autorizacoesParaExclusao ?? [])
      .filter((autorizacao) => autorizacao.demonstrativo === true || autorizacao.global_test_scope === true || correspondeEmailConectorTeste(autorizacao.email))
      .map((autorizacao) => autorizacao.claimed_by)
      .filter((id): id is string => typeof id === "string"));
    const { data: mapeamentos, error } = await admin
      .from("mapeamentos_ambientes")
      .select("id,conector_id,nucleo_id,nome,municipio,tipo,status,versao_atual,possivel_duplicado,possivel_duplicado_de,created_at,submitted_at,evidencias_ids,forma_realizacao,participantes_identificacao")
      .eq("status", "em_validacao")
      .order("submitted_at", { ascending: true });

    if (error) {
      registrarFalhaListaAmbientes("mapeamentos_ambientes", error);
      throw new Error(`AMBIENTES_INDISPONIVEIS:${motivoAmigavelLeituraAmbientes(error.code)}`);
    }
    const mapeamentosVisiveis = (mapeamentos ?? []).filter((registro) => !idsExcluidos.has(registro.conector_id));
    if (!mapeamentosVisiveis.length) return { mapeamentos: [] };

    const ids = mapeamentosVisiveis.map((item) => item.id);
    const [respostas, revisoes] = await Promise.all([
      admin
        .from("respostas_mapeamento_ambiente")
        .select("mapeamento_id,versao,respostas")
        .in("mapeamento_id", ids),
      admin
        .from("revisoes_mapeamento_ambiente")
        .select("mapeamento_id,decisao,comentario,created_at")
        .in("mapeamento_id", ids)
        .order("created_at", { ascending: false }),
    ]);

    if (respostas.error || revisoes.error) {
      if (respostas.error) registrarFalhaListaAmbientes("respostas_mapeamento_ambiente", respostas.error);
      if (revisoes.error) registrarFalhaListaAmbientes("revisoes_mapeamento_ambiente", revisoes.error);
      throw new Error("AMBIENTES_INDISPONIVEIS:Não foi possível carregar os detalhes dos ambientes para revisão. Tente novamente.");
    }

    return {
      mapeamentos: mapeamentosVisiveis.map((item) => ({
        ...item,
        resposta: respostas.data?.find((r) => r.mapeamento_id === item.id && r.versao === item.versao_atual)?.respostas ?? {},
        revisoes: revisoes.data?.filter((r) => r.mapeamento_id === item.id) ?? [],
      })),
    };
  });

/** Retorna somente totais agregados de autorizações ativas, sem expor registros pessoais. */
export const contarConectoresAtivosPorNucleo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await exigirCoordenacao(context);
    const { data, error } = await admin
      .from("conectores_autorizados")
      .select("nucleo_id,role,ativo")
      .eq("role", "CONECTOR")
      .eq("ativo", true)
      .not("nucleo_id", "is", null);

    if (error) throw new Error("Não foi possível carregar a contagem de Conectores.");
    return contarConectoresPorNucleo(data ?? []);
  });

export const revisarMapeamentoAmbiente = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({
    id: z.string().uuid(),
    aprovar: z.boolean(),
    comentario: z.string().trim().max(2000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const admin = await exigirCoordenacao(context);
    if (!data.aprovar && !data.comentario) throw new Error("Informe os ajustes solicitados ao Conector.");
    const { error } = await admin.rpc("revisar_mapeamento_ambiente", {
      p_id: data.id,
      p_revisor_id: context.userId,
      p_aprovar: data.aprovar,
      p_comentario: data.comentario,
    });
    if (error) throw new Error(error.message || "Não foi possível revisar o mapeamento.");
    return { ok: true };
  });

export const revisarSuporte = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({
    id: z.string().uuid(), versao: z.number().int().positive(), aprovar: z.boolean(), comentario: z.string().trim().max(2000),
  }).parse(data))
  .handler(async ({ data, context }) => {
    // A RPC usa o usuário da sessão e verifica Coordenação ativa. Nenhuma chave privilegiada.
    if (!data.aprovar && !data.comentario) throw Error("Informe os ajustes solicitados ao Conector.");
    const { error } = await context.supabase.rpc("revisar_mapeamento_suporte", {
      p_id: data.id, p_versao: data.versao, p_aprovar: data.aprovar, p_comentario: data.comentario,
    });
    if (error) throw Error(error.code === "PT409" ? "A versão ou a situação do cadastro já mudou. Atualize a fila."
      : error.code === "PT403" ? "Seu perfil não pode revisar este cadastro." : "Não foi possível registrar a decisão.");
    return { ok: true };
  });

export const listarUsuarios = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await exigirAdministrador(context);
    const [autComEscopo, perfis, roles, nucleos] = await Promise.all([
      (admin as any).from("conectores_autorizados").select("id,nome,email,nucleo_id,role,ativo,demonstrativo,claimed_by,claimed_at,created_at,global_test_scope").order("nome"),
      admin.from("perfis").select("user_id,nome,email,nucleo_id,ativo,created_at"),
      admin.from("user_roles").select("user_id,role"),
      admin.from("nucleos_territoriais").select("id,nome").order("nome"),
    ]);
    const aut = autComEscopo.error && ["PGRST204", "PGRST205", "42703"].includes(autComEscopo.error.code ?? "")
      ? await admin.from("conectores_autorizados").select("id,nome,email,nucleo_id,role,ativo,demonstrativo,claimed_by,claimed_at,created_at").order("nome")
      : autComEscopo;
    if (aut.error || perfis.error || roles.error || nucleos.error) throw new Error("Não foi possível carregar os usuários.");
    type AutorizacaoUsuario = { id: string; nome: string; email: string; nucleo_id: string | null; role: string; ativo: boolean; demonstrativo: boolean; claimed_by: string | null; claimed_at: string | null; created_at: string; global_test_scope?: boolean };
    const usuarios = ((aut.data ?? []) as AutorizacaoUsuario[]).map((a) => {
      const perfil = a.claimed_by ? perfis.data?.find((p) => p.user_id === a.claimed_by) : undefined;
      const role = a.claimed_by ? roles.data?.find((r) => r.user_id === a.claimed_by)?.role : undefined;
      return {
        id: a.id,
        userId: a.claimed_by,
        nome: perfil?.nome ?? a.nome,
        email: a.email,
        nucleoId: perfil ? perfil.nucleo_id : a.nucleo_id,
        papel: role ?? a.role,
        ativo: a.ativo && (perfil ? perfil.ativo : true),
        demonstrativo: a.demonstrativo,
        abrangenciaGlobalTeste: a.global_test_scope === true,
        acessoCriado: Boolean(a.claimed_by),
        criadoEm: a.created_at,
        souEu: a.claimed_by === context.userId,
      };
    });
    return { usuarios, nucleos: nucleos.data ?? [] };
  });

export const salvarUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: z.string().uuid().optional(),
    nome: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(255).transform((e) => e.toLowerCase()),
    papel: papelSchema,
    nucleoId: z.string().max(60).nullable(),
    abrangenciaGlobalTeste: z.boolean().optional().default(false),
    senhaInicial: z.string().min(10).max(72).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const admin = await exigirAdministrador(context);
    const erroNucleo = validarNucleoUsuario(data.papel, data.nucleoId, data.abrangenciaGlobalTeste);
    if (erroNucleo) throw new Error(erroNucleo);
    if (data.id && data.senhaInicial) throw new Error("A senha inicial só pode ser definida ao criar uma conta nova. Use o fluxo de redefinição para acessos existentes.");
    if (!data.id && !data.senhaInicial) throw new Error("Informe uma senha inicial para criar a conta.");
    if (!data.id && data.abrangenciaGlobalTeste && !correspondeEmailConectorTeste(data.email)) {
      throw new Error("A abrangência global está reservada à conta Conector Teste autorizada.");
    }
    if (!data.id && correspondeEmailConectorTeste(data.email)
      && (data.papel !== "CONECTOR" || !data.abrangenciaGlobalTeste || data.nucleoId !== null)) {
      throw new Error("A conta Conector Teste exige papel CONECTOR, abrangência global e ausência de Núcleo.");
    }
    if (data.nucleoId) {
      const { data: n } = await admin.from("nucleos_territoriais").select("id").eq("id", data.nucleoId).maybeSingle();
      if (!n) throw new Error("Núcleo Territorial inválido.");
    }
    if (!data.id) {
      const { data: existe, error: erroBusca } = await admin.from("conectores_autorizados")
        .select("id").eq("email", data.email).maybeSingle();
      if (erroBusca) throw new Error("Não foi possível verificar se o e-mail já está autorizado.");
      if (existe) throw new Error("Este e-mail já está cadastrado.");

      // createUser executa somente no servidor. Se o e-mail já existe no Auth,
      // a operação falha sem atualizar nem reutilizar a conta existente.
      const { data: criado, error: erroAuth } = await admin.auth.admin.createUser({
        email: data.email,
        password: data.senhaInicial!,
        email_confirm: true,
      });
      if (erroAuth || !criado.user) {
        const codigo = (erroAuth as { code?: string } | null)?.code;
        if (codigo === "email_exists" || codigo === "user_already_exists") {
          throw new Error("Este e-mail já possui uma conta no Authentication. Nenhuma conta existente foi alterada.");
        }
        if (erroAuth?.message.toLowerCase().includes("weak")) throw new Error("Senha fraca. Use uma senha mais longa e difícil de adivinhar.");
        throw new Error("Não foi possível criar a conta no Authentication.");
      }

      const usuarioAuthId = criado.user.id;
      const { error: erroPersistencia } = await (admin as any).rpc("admin_criar_usuario_completo", {
        p_admin_id: context.userId,
        p_auth_user_id: usuarioAuthId,
        p_nome: data.nome,
        p_email: data.email,
        p_role: data.papel,
        p_nucleo_id: data.nucleoId,
        p_global_test_scope: data.abrangenciaGlobalTeste,
      });
      if (erroPersistencia) {
        // RPC é transacional. Confirmamos se houve commit antes de compensar,
        // para não remover uma conta já vinculada em caso de resposta de rede perdida.
        const { data: vinculo, error: erroVerificacao } = await admin.from("conectores_autorizados")
          .select("claimed_by").eq("email", data.email).maybeSingle();
        if (!erroVerificacao && vinculo?.claimed_by === usuarioAuthId) return { ok: true };
        if (!erroVerificacao && vinculo?.claimed_by !== usuarioAuthId) {
          const { error: erroCompensacao } = await admin.auth.admin.deleteUser(usuarioAuthId, false);
          if (erroCompensacao) throw new Error("A conta Auth foi criada, mas a autorização não foi persistida e a compensação automática falhou. A equipe Admin precisa reconciliar esse novo UID.");
          if (["PGRST202", "42883"].includes(erroPersistencia.code ?? "")) {
            throw new Error("A migration local de criação segura ainda precisa ser aplicada ao banco. A conta Auth criada nesta tentativa foi removida; nenhuma autorização foi salva.");
          }
          if (["23505", "PT409"].includes(erroPersistencia.code ?? "")) throw new Error("O e-mail ou a autorização já foi utilizado por outra conta. Nenhum usuário existente foi alterado.");
          if (["PT400", "PT403", "PT404"].includes(erroPersistencia.code ?? "")) throw new Error(erroPersistencia.message || "A criação foi recusada pela validação segura. Nenhuma autorização foi salva.");
          throw new Error("Não foi possível persistir o perfil, o papel e a autorização. A conta criada nesta tentativa foi removida.");
        }
        throw new Error("Não foi possível confirmar o resultado da persistência. A conta pode ter sido criada; consulte a lista Admin antes de tentar novamente.");
      }
      return { ok: true };
    } else {
      const { data: atual, error: erroAtual } = await admin.from("conectores_autorizados")
        .select("id,email,role,ativo,claimed_by").eq("id", data.id).maybeSingle();
      if (erroAtual) throw new Error("Não foi possível carregar o acesso selecionado.");
      if (!atual) throw new Error("Usuário não encontrado.");
      if (atual.claimed_by === context.userId && data.papel !== "ADMINISTRADOR") {
        throw new Error("Você não pode alterar o seu próprio papel de Administrador.");
      }
      if (atual.claimed_by && data.email !== atual.email) throw new Error("O e-mail de um acesso já criado não pode ser alterado.");
    }
    const { error } = await (admin as any).rpc("admin_salvar_usuario_autorizado", {
      p_admin_id: context.userId,
      p_autorizacao_id: data.id ?? null,
      p_nome: data.nome,
      p_email: data.email,
      p_role: data.papel,
      p_nucleo_id: data.nucleoId,
      p_global_test_scope: data.abrangenciaGlobalTeste,
    });
    if (error?.code === "23505" || error?.code === "PT409") {
      throw new Error(data.abrangenciaGlobalTeste
        ? "A abrangência global já está habilitada para outra conta de teste."
        : "Este e-mail já está cadastrado.");
    }
    if (["PGRST202", "42883"].includes(error?.code ?? "")) {
      throw new Error("O salvamento seguro exige a migration 20261208000200_criar_conector_global_autorizado.sql, após as migrations de abrangência e salvamento. Nenhuma alteração foi aplicada.");
    }
    if (["PT400", "PT403", "PT404"].includes(error?.code ?? "")) {
      throw new Error(error.message || "A configuração do usuário foi recusada. Nenhuma alteração foi aplicada.");
    }
    if (error) throw new Error("Não foi possível salvar as alterações. Nenhuma alteração foi aplicada.");
    return { ok: true };
  });

export const alterarStatusUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), ativo: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const admin = await exigirAdministrador(context);
    const { data: atual } = await admin.from("conectores_autorizados").select("claimed_by").eq("id", data.id).maybeSingle();
    if (!atual) throw new Error("Usuário não encontrado.");
    if (atual.claimed_by === context.userId) throw new Error("Você não pode desativar o seu próprio acesso.");
    await admin.from("conectores_autorizados").update({ ativo: data.ativo }).eq("id", data.id);
    if (atual.claimed_by) {
      await admin.from("perfis").update({ ativo: data.ativo }).eq("user_id", atual.claimed_by);
      await admin.auth.admin.updateUserById(atual.claimed_by, { ban_duration: data.ativo ? "none" : "876000h" });
    }
    return { ok: true };
  });

/** Exclusão definitiva permitida somente para a conta CONECTOR de teste.
 * O preflight é somente leitura e qualquer erro de consulta cancela a operação.
 */
export const excluirUsuarioConectorTeste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const admin = await exigirAdministrador(context);
    const { data: autorizacao, error: erroAutorizacao } = await admin
      .from("conectores_autorizados")
      .select("id,email,claimed_by")
      .eq("id", data.id)
      .maybeSingle();

    if (erroAutorizacao) throw new Error("Não foi possível verificar a autorização da conta. Nenhuma exclusão foi realizada.");
    if (!autorizacao || !correspondeEmailConectorTeste(autorizacao.email)) {
      throw new Error("A exclusão definitiva está disponível somente para o e-mail exato da conta CONECTOR de teste.");
    }
    if (autorizacao.claimed_by === context.userId) throw new Error("Não é permitido excluir a própria conta administrativa.");

    const idVinculado = autorizacao.claimed_by;
    let userId = idVinculado;
    let emailAuth: string | null = null;
    if (userId) {
      const { data: conta, error } = await admin.auth.admin.getUserById(userId);
      if (error) throw new Error("Não foi possível confirmar a identidade vinculada. Nenhuma exclusão foi realizada.");
      if (!conta.user) throw new Error("A autorização aponta para uma identidade inexistente. Verifique o vínculo antes de excluir.");
      emailAuth = conta.user.email ?? null;
    }

    // Recupera uma identidade ainda não reivindicada, sem aceitar IDs do navegador.
    if (!idVinculado) {
      let podeHaverMaisContas = false;
      for (let page = 1; page <= 100 && !userId; page++) {
        const { data: lista, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw new Error("Não foi possível verificar a identidade de autenticação. Nenhuma exclusão foi realizada.");
        const conta = lista.users.find((u) => correspondeEmailConectorTeste(u.email));
        userId = conta?.id ?? null;
        emailAuth = conta?.email ?? null;
        podeHaverMaisContas = lista.users.length === 1000;
        if (!podeHaverMaisContas) break;
      }
      if (!userId && podeHaverMaisContas) throw new Error("Não foi possível concluir a busca da identidade Auth. Nenhuma exclusão foi realizada.");
    }
    if (!userId || !autorizacaoCorrespondeIdentidadeTeste({
      emailAutorizacao: autorizacao.email,
      emailAuth,
      claimedBy: idVinculado,
      authUserId: userId,
    })) {
      throw new Error("A autorização e a identidade do Supabase Auth não correspondem à mesma conta. Nenhuma exclusão foi realizada.");
    }

    const bloqueios: string[] = [];
    if (userId) {
      const idUsuario = userId;
      const consultas: Array<{ tabela: string; descricao: string; filtrar: (consulta: any) => any }> = [
        { tabela: "atividades_conectores", descricao: "atividades registradas", filtrar: (q) => q.or(`conector_id.eq.${idUsuario},conector_participante_id.eq.${idUsuario}`) },
        { tabela: "mapeamentos_ambientes", descricao: "cadastros de ambientes", filtrar: (q) => q.or(`conector_id.eq.${idUsuario},conector_participante_id.eq.${idUsuario}`) },
        { tabela: "revisoes_mapeamento_ambiente", descricao: "revisões de ambientes", filtrar: (q) => q.eq("revisor_id", idUsuario) },
        { tabela: "pontuacoes_missoes", descricao: "histórico de pontuação", filtrar: (q) => q.eq("user_id", idUsuario) },
        { tabela: "evidencias_fotograficas", descricao: "evidências fotográficas", filtrar: (q) => q.eq("autor_id", idUsuario) },
        { tabela: "mapeamentos_suportes", descricao: "cadastros de suporte", filtrar: (q) => q.or(`conector_id.eq.${idUsuario},conector_participante_id.eq.${idUsuario}`) },
        { tabela: "revisoes_mapeamento_suporte", descricao: "revisões de suporte", filtrar: (q) => q.eq("revisor_id", idUsuario) },
        { tabela: "entrevistas_ouvir", descricao: "entrevistas OUVIR", filtrar: (q) => q.eq("conector_id", idUsuario) },
        { tabela: "avaliacoes_entrevista_ouvir", descricao: "avaliações OUVIR", filtrar: (q) => q.eq("avaliador_id", idUsuario) },
      ];

      for (const item of consultas) {
        const consulta = (admin as any).from(item.tabela).select("id", { count: "exact", head: true });
        const { count, error } = await item.filtrar(consulta);
        if (error) {
          console.error("[admin.excluirUsuarioConectorTeste] Falha no preflight", { tabela: item.tabela, codigo: error.code ?? "desconhecido" });
          throw new Error("Não foi possível verificar todo o histórico da conta. A exclusão foi cancelada.");
        }
        if ((count ?? 0) > 0) bloqueios.push(`${item.descricao} (${count})`);
      }
    }

    if (bloqueios.length) {
      throw new Error(`A conta possui histórico que precisa ser preservado: ${bloqueios.join(", ")}. Nenhuma exclusão foi realizada.`);
    }

    // O Auth Admin API é a única etapa capaz de remover a identidade e liberar o e-mail.
    // Ele também recusa a exclusão quando há referências FK privadas ou arquivos Storage próprios.
    if (userId) {
      const { error } = await admin.auth.admin.deleteUser(userId, false);
      if (error) {
        console.error("[admin.excluirUsuarioConectorTeste] Auth recusou exclusão", { codigo: error.code ?? "desconhecido" });
        throw new Error("O Supabase não concluiu a exclusão da identidade. Pode haver uma referência, arquivo vinculado ou falha de serviço. Nenhum cadastro de identidade foi removido.");
      }
    }

    // Limpa apenas os registros de identidade/autorização depois da remoção da conta Auth.
    for (const tabela of ["user_roles", "perfis", "conectores_autorizados"] as const) {
      const coluna = tabela === "conectores_autorizados" ? "id" : "user_id";
      const valor = tabela === "conectores_autorizados" ? autorizacao.id : idVinculado ?? userId;
      if (tabela !== "conectores_autorizados" && !valor) continue;
      const { error } = await (admin as any).from(tabela).delete().eq(coluna, valor);
      if (error) {
        console.error("[admin.excluirUsuarioConectorTeste] Falha ao limpar autorização", { tabela, codigo: error.code ?? "desconhecido" });
        throw new Error("A identidade Auth foi removida, mas a limpeza do cadastro administrativo falhou. Solicite a repetição da limpeza; o e-mail já pode estar liberado.");
      }
    }
    return { ok: true };
  });

export const enviarRedefinicaoSenha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), origem: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const admin = await exigirAdministrador(context);
    const { data: atual } = await admin.from("conectores_autorizados").select("email,claimed_by,ativo").eq("id", data.id).maybeSingle();
    if (!atual) throw new Error("Usuário não encontrado.");
    if (!atual.ativo) throw new Error("Ative o acesso antes de enviar a redefinição.");
    if (!atual.claimed_by) return { tipo: "primeiro_acesso" as const };
    const origem = new URL(data.origem).origin;
    const { error } = await admin.auth.resetPasswordForEmail(atual.email, { redirectTo: `${origem}/reset-password` });
    if (error) throw new Error("Não foi possível enviar o e-mail de redefinição.");
    return { tipo: "redefinicao" as const };
  });

/** Exceções: contas de teste/institucionais cuja senha é definida pelo Administrador. */
const CONTAS_SENHA_ADMIN: Record<string, "COORDENACAO" | "CONECTOR"> = {
  "projeto.caminhosdainovacao@gmail.com": "COORDENACAO",
  "conector.caminhosdainovacao@gmail.com": "CONECTOR",
};

export const definirSenhaCoordenacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), senha: z.string().min(10).max(72) }).parse(d))
  .handler(async ({ data, context }) => {
    const admin = await exigirAdministrador(context);
    const { data: a } = await admin.from("conectores_autorizados").select("id,nome,email,nucleo_id,role,ativo,demonstrativo,claimed_by").eq("id", data.id).maybeSingle();
    const papelPermitido = a ? CONTAS_SENHA_ADMIN[a.email] : undefined;
    if (!a || !papelPermitido || a.role !== papelPermitido) {
      throw new Error("Esta ação é permitida somente para as contas institucionais de teste.");
    }
    if (!a.ativo) throw new Error("Ative o acesso antes de definir a senha.");

    let userId = a.claimed_by as string | null;
    if (!userId) {
      for (let page = 1; page <= 10 && !userId; page++) {
        const { data: lista, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
        if (error) throw new Error("Não foi possível consultar as contas de acesso.");
        userId = lista.users.find((u) => u.email?.toLowerCase() === a.email)?.id ?? null;
        if (lista.users.length < 200) break;
      }
    }

    if (userId) {
      // Também sincroniza o e-mail de autenticação com o cadastro autorizado.
      const { error } = await admin.auth.admin.updateUserById(userId, { email: a.email, password: data.senha, email_confirm: true });
      if (error) throw new Error(error.message?.toLowerCase().includes("weak") ? "Senha muito fraca. Use letras, números e símbolos." : "Não foi possível definir a senha.");
    } else {
      const { data: criado, error } = await admin.auth.admin.createUser({ email: a.email, password: data.senha, email_confirm: true });
      if (error || !criado.user) throw new Error(error?.message?.toLowerCase().includes("weak") ? "Senha muito fraca. Use letras, números e símbolos." : "Não foi possível criar o acesso.");
      userId = criado.user.id;
    }

    if (!a.claimed_by) {
      const { data: perfil } = await admin.from("perfis").select("user_id").eq("user_id", userId).maybeSingle();
      if (!perfil) {
        const { error } = await admin.from("perfis").insert({ user_id: userId, nome: a.nome, email: a.email, nucleo_id: a.nucleo_id, demonstrativo: a.demonstrativo });
        if (error) throw new Error("Não foi possível criar o perfil.");
      }
      await admin.from("user_roles").delete().eq("user_id", userId);
      const { error: rErr } = await admin.from("user_roles").insert({ user_id: userId, role: papelPermitido });
      if (rErr) throw new Error("Não foi possível atribuir o papel.");
      await admin.from("conectores_autorizados").update({ claimed_by: userId, claimed_at: new Date().toISOString() }).eq("id", a.id);
    } else {
      await admin.from("perfis").update({ email: a.email }).eq("user_id", userId);
    }
    return { ok: true };
  });
