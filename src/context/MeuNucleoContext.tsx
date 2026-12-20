import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  indicadoresIndividuais,
  indicadoresNucleo,
  metaTotalDimensao,
  missaoTerritorialMap,
  missoesTerritorio,
  ordemDimensoes,
} from "@/data/missoes.config";
import { tipoAtividadeMap } from "@/data/atividades.config";
import { calcularProgressoPorMovimento, missoesDoMovimento } from "@/data/movimentos";
import { calcularMissoes, somarPontuacao } from "@/data/pontuacao";
import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { contribuicoesProgressoSuporte } from "@/data/mapeamentoSuporte";
import { MeuNucleoContext, type MeuNucleoState } from "@/context/meuNucleoBase";
import { supabase } from "@/integrations/supabase/client";
import { vincularPerfilAutorizado } from "@/lib/acesso.functions";
import { consultarAcessoMapeamento } from "@/lib/mapeamentoAmbiente.functions";
import { erroParticipantes } from "@/lib/participantesAtividade";
import type {
  AtividadeRegistrada,
  Conector,
  DimensaoId,
  FonteProgressoTerritorio,
  PerfilConector,
  RegistroJornada,
  StatusAtividade,
  StatusValidacaoRegistro,
} from "@/types";
import type { Json } from "@/integrations/supabase/types";

export type { MeuNucleoState, ResultadoRegistro } from "@/context/meuNucleoBase";

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]).join("").toUpperCase();
}

function statusValidacaoDe(status: AtividadeRegistrada["status"]): StatusValidacaoRegistro {
  if (status === "aprovada") return "aprovado";
  if (status === "ajustes_solicitados") return "ajustes_solicitados";
  return "em_validacao";
}

function missoesDaAtividade(tipoId: string, missaoId?: string) {
  if (missaoId === "des-mapeamento-oportunidades" || missaoId === "des-mapeamento-lacunas") return [missaoId];
  const fontes = tipoAtividadeMap[tipoId]?.fontes ?? [];
  const ids = missoesTerritorio.filter((m) => m.ativo && fontes.includes(m.fonteProgresso)).map((m) => m.id);
  if (missaoId && !ids.includes(missaoId)) ids.unshift(missaoId);
  return ids;
}

function mapearDadosEspecificos(valor: Json | null | undefined): Record<string, string | string[]> {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return {};
  return Object.fromEntries(Object.entries(valor).filter(([, resposta]) =>
    typeof resposta === "string" || (Array.isArray(resposta) && resposta.every((item) => typeof item === "string")),
  )) as Record<string, string | string[]>;
}

function mapearAtividade(row: {
  id: string; conector_id: string; nucleo_id: string | null; tipo_id: string; missao_id: string | null;
  data: string; municipio: string; local: string; titulo: string; descricao: string; atores: string;
  resultados: string; observacoes: string; localizacao: string; evidencia_foto: string | null;
  evidencia_documento: string | null; evidencia_link: string | null; fonte_contribuicao: string | null;
  missoes_relacionadas: string[]; status: string; created_at: string; demonstrativo: boolean;
  evidencias_ids: string[] | null; origem_dados_secundarios: boolean;
  forma_realizacao: "individual" | "dupla" | null; conector_participante_id: string | null;
  participantes_adicionais_ids?: string[] | null; participantes_identificacao: unknown; dados_especificos?: Json | null;
}): AtividadeRegistrada {
  return {
    id: row.id,
    demonstrativo: row.demonstrativo,
    conectorId: row.conector_id,
    nucleoId: row.nucleo_id ?? "",
    tipoId: row.tipo_id,
    missaoId: row.missao_id ?? undefined,
    data: row.data,
    municipio: row.municipio,
    local: row.local,
    titulo: row.titulo,
    descricao: row.descricao,
    atores: row.atores,
    resultados: row.resultados,
    observacoes: row.observacoes,
    localizacao: row.localizacao,
    evidenciaFoto: row.evidencia_foto ?? undefined,
    evidenciaDocumento: row.evidencia_documento ?? undefined,
    evidenciaLink: row.evidencia_link ?? undefined,
    evidenciasIds: row.evidencias_ids ?? [],
    origemDadosSecundarios: row.origem_dados_secundarios ?? false,
    formaRealizacao: row.forma_realizacao ?? null,
    conectorParticipanteId: row.conector_participante_id ?? null,
    participantesAdicionaisIds: row.participantes_adicionais_ids ?? [],
    participantesIdentificacao: row.participantes_identificacao,
    dadosEspecificos: mapearDadosEspecificos(row.dados_especificos),
    fonteContribuicao: (row.fonte_contribuicao as FonteProgressoTerritorio | null) ?? undefined,
    missoesRelacionadas: row.missoes_relacionadas,
    status: row.status as StatusAtividade,
    criadoEm: row.created_at,
  };
}

export function MeuNucleoProvider({ children, fallbackOnUnavailable = false }: { children: ReactNode; fallbackOnUnavailable?: boolean }) {
  const [perfil, setPerfil] = useState<PerfilConector | null>(null);
  const [nomeNucleoBanco, setNomeNucleoBanco] = useState<string | null>(null);
  const [conectoresNucleo, setConectoresNucleo] = useState<Conector[]>([]);
  const [atividades, setAtividades] = useState<AtividadeRegistrada[]>([]);
  const [atividadesCompartilhadas, setAtividadesCompartilhadas] = useState<AtividadeRegistrada[]>([]);
  const [mapeamentosAmbienteAprovados, setMapeamentosAmbienteAprovados] = useState<RegistroJornada[]>([]);
  const [mapeamentosAmbienteDoAutor, setMapeamentosAmbienteDoAutor] = useState<RegistroJornada[]>([]);
  const [mapeamentosAmbienteDoConector, setMapeamentosAmbienteDoConector] = useState<RegistroJornada[]>([]);
  const [mapeamentosSuporte, setMapeamentosSuporte] = useState<RegistroJornada[]>([]);
  const [entrevistasOuvirAprovadas, setEntrevistasOuvirAprovadas] = useState<string[]>([]);
  const [pontuacoesRegistrosParticipante, setPontuacoesRegistrosParticipante] = useState<RegistroJornada[]>([]);
  const [carregando, setCarregando] = useState(true);
  // Indica que a consulta de atividades terminou (com ou sem erro), para páginas que retomam um registro pelo id.
  const [atividadesCarregadas, setAtividadesCarregadas] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [abrangenciaGlobalTeste, setAbrangenciaGlobalTeste] = useState(false);

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        const user = userData.user;
        if (userError || !user) throw new Error("Sua sessão não está disponível.");

        let perfilResult = await supabase.from("perfis").select("*").eq("user_id", user.id).maybeSingle();
        if (!perfilResult.error && !perfilResult.data) {
          await vincularPerfilAutorizado();
          perfilResult = await supabase.from("perfis").select("*").eq("user_id", user.id).maybeSingle();
        }
        if (perfilResult.error || !perfilResult.data || !perfilResult.data.ativo) {
          throw new Error("Seu perfil não está autorizado para acessar a Jornada.");
        }

        const roleResult = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
        if (roleResult.error || !roleResult.data) throw new Error("O papel deste perfil não foi encontrado.");
        // Somente Conectores exigem Núcleo; Coordenação e Administração têm atuação transversal.
        if (roleResult.data.role === "CONECTOR" && !perfilResult.data.nucleo_id) {
          const escopo = await consultarAcessoMapeamento();
          if (!escopo.global) throw new Error("Este perfil não possui um Núcleo Territorial vinculado.");
          setAbrangenciaGlobalTeste(true);
        }
        if (!ativo) return;

        setPerfil({
          userId: user.id,
          nome: perfilResult.data.nome,
          email: perfilResult.data.email,
          nucleoId: perfilResult.data.nucleo_id,
          perfil: roleResult.data.role,
          ativo: perfilResult.data.ativo,
          demonstrativo: perfilResult.data.demonstrativo,
        });
      } catch (error) {
        if (ativo) setErro(error instanceof Error ? error.message : "Não foi possível carregar a Jornada.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  const nucleoDoPerfil = perfil?.nucleoId;
  useEffect(() => {
    if (nucleoDoPerfil === undefined) return;
    let ativo = true;
    async function carregarNucleo() {
      const nucleo = nucleoDoPerfil
        ? supabase.from("nucleos_territoriais").select("id,nome").eq("id", nucleoDoPerfil).maybeSingle()
        : Promise.resolve({ data: null, error: null });
      const equipe = nucleoDoPerfil
        ? supabase.from("perfis").select("user_id,nome,email,nucleo_id,ativo,demonstrativo").eq("nucleo_id", nucleoDoPerfil).eq("ativo", true)
        : Promise.resolve({ data: [], error: null });
      const consultaAtividades = supabase.from("atividades_conectores").select("*");
      const registros = nucleoDoPerfil
        ? consultaAtividades.eq("nucleo_id", nucleoDoPerfil)
        : abrangenciaGlobalTeste ? consultaAtividades.eq("conector_id", perfil?.userId ?? "")
        : perfil?.perfil === "CONECTOR" ? consultaAtividades.eq("nucleo_id", "__sem_nucleo__") : consultaAtividades;
      const consultaAmbientes = supabase.from("mapeamentos_ambientes")
        .select("id,conector_id,nome,municipio,status,created_at,approved_at").neq("status", "rascunho");
      const ambientesAprovados = nucleoDoPerfil
        ? consultaAmbientes.eq("nucleo_id", nucleoDoPerfil)
        : abrangenciaGlobalTeste ? consultaAmbientes.eq("conector_id", perfil?.userId ?? "").eq("nucleo_id", "__sem_nucleo__")
        : perfil?.perfil === "CONECTOR" ? consultaAmbientes.eq("nucleo_id", "__sem_nucleo__") : consultaAmbientes;
      const ambientesDoConector = supabase.from("mapeamentos_ambientes")
        .select("id,conector_id,nome,municipio,status,created_at,approved_at")
        .eq("conector_id", perfil?.userId ?? "").eq("status", "aprovado");
      const [nucleoResult, equipeResult, atividadesResult, ambientesResult, ambientesConectorResult] = await Promise.allSettled([
        nucleo,
        equipe,
        registros.order("created_at", { ascending: false }),
        ambientesAprovados,
        ambientesDoConector,
      ]);
      if (!ativo) return;
      setNomeNucleoBanco(nucleoResult.status === "fulfilled" && !nucleoResult.value.error
        ? nucleoResult.value.data?.nome ?? null
        : null);
      if (equipeResult.status === "fulfilled" && !equipeResult.value.error) {
        setConectoresNucleo((equipeResult.value.data ?? []).map((membro) => {
          const conector: Conector = {
            id: membro.user_id,
            nome: membro.nome,
            papel: "Conector Territorial",
            iniciais: iniciais(membro.nome),
            foco: "Atuação territorial",
            email: membro.email,
            ativo: membro.ativo,
            demonstrativo: membro.demonstrativo,
          };
          if (membro.nucleo_id) conector.nucleoId = membro.nucleo_id;
          return conector;
        }));
      } else {
        console.warn("Não foi possível carregar a equipe do Núcleo.");
      }
      if (atividadesResult.status === "fulfilled" && !atividadesResult.value.error) {
        setAtividades((atuais) => {
          const idsDemonstrativos = new Set((equipeResult.status === "fulfilled" ? equipeResult.value.data ?? [] : [])
            .filter((membro) => membro.demonstrativo === true).map((membro) => membro.user_id));
          if (perfil?.demonstrativo === true) idsDemonstrativos.add(perfil.userId);
          const carregadas = (atividadesResult.value.data ?? [])
            .filter((atividade) => atividade.demonstrativo !== true && !idsDemonstrativos.has(atividade.conector_id))
            .map(mapearAtividade);
          const idsLocais = new Set(atuais.map(({ id }) => id));
          return [...atuais, ...carregadas.filter(({ id }) => !idsLocais.has(id))];
        });
      } else {
        console.warn("Não foi possível carregar as atividades do Núcleo.");
      }
      setAtividadesCarregadas(true);
      if (ambientesResult.status === "fulfilled" && !ambientesResult.value.error) {
        const idsDemonstrativos = new Set((equipeResult.status === "fulfilled" ? equipeResult.value.data ?? [] : [])
          .filter((membro) => membro.demonstrativo === true).map((membro) => membro.user_id));
        if (perfil?.demonstrativo === true) idsDemonstrativos.add(perfil.userId);
        const ambientesVisiveis = (ambientesResult.value.data ?? []).filter((ambiente) => !idsDemonstrativos.has(ambiente.conector_id));
        const mapearAmbiente = (ambiente: (typeof ambientesVisiveis)[number]): RegistroJornada => ({
          id: `mapeamento-ambiente-${ambiente.id}`,
          missaoId: "exp-ambiente",
          fonte: "ambientes_inovacao",
          titulo: ambiente.nome ?? "Ambiente de inovação",
          descricao: "Mapeamento aprovado pela Coordenação.",
          data: ambiente.approved_at ?? ambiente.created_at,
          local: "",
          atores: "",
          resultado: "",
          localizacao: "",
          municipio: ambiente.municipio ?? undefined,
          statusValidacao: ambiente.status === "aprovado"
            ? "aprovado"
            : ambiente.status === "ajustes_solicitados" ? "ajustes_solicitados" : "em_validacao",
          criadoEm: ambiente.created_at,
        });
        setMapeamentosAmbienteAprovados(ambientesVisiveis.map(mapearAmbiente));
        // Mesma consulta, só os enviados pelo próprio autor: usados em "Minha atuação".
        setMapeamentosAmbienteDoAutor(ambientesVisiveis.filter((ambiente) => ambiente.conector_id === perfil?.userId).map(mapearAmbiente));
      } else {
        const codigo = ambientesResult.status === "fulfilled" ? ambientesResult.value.error?.code : undefined;
        if (codigo !== "42P01" && codigo !== "PGRST205" && codigo !== "PGRST204") {
          console.warn("Não foi possível carregar os ambientes aprovados para o progresso da missão.");
        }
      }
      if (ambientesConectorResult.status === "fulfilled" && !ambientesConectorResult.value.error) {
        setMapeamentosAmbienteDoConector((perfil?.demonstrativo === true ? [] : ambientesConectorResult.value.data ?? []).map((ambiente) => ({
          id: `mapeamento-ambiente-${ambiente.id}`,
          missaoId: "exp-ambiente",
          fonte: "ambientes_inovacao",
          titulo: ambiente.nome ?? "Ambiente de inovação",
          descricao: "Mapeamento aprovado pela Coordenação.",
          data: ambiente.approved_at ?? ambiente.created_at,
          local: "", atores: "", resultado: "", localizacao: "",
          municipio: ambiente.municipio ?? undefined,
          statusValidacao: "aprovado",
          criadoEm: ambiente.created_at,
        })));
      }
    }
    void carregarNucleo();
    return () => { ativo = false; };
  }, [nucleoDoPerfil, perfil?.perfil, perfil?.userId, perfil?.demonstrativo, abrangenciaGlobalTeste]);

  useEffect(() => {
    if (perfil?.perfil !== "CONECTOR") return;
    if (abrangenciaGlobalTeste) {
      setMapeamentosAmbienteAprovados([]);
      setMapeamentosAmbienteDoConector([]);
      setMapeamentosSuporte([]);
      setEntrevistasOuvirAprovadas([]);
      return;
    }
    let ativo = true;
    async function carregarCompartilhadas(userId: string) {
      const { data, error } = await supabase.from("atividades_conectores").select("*")
        .or(`conector_participante_id.eq.${userId},participantes_adicionais_ids.cs.{${userId}}`).neq("status", "rascunho").order("created_at", { ascending: false });
      if (!ativo) return;
      if (error) {
        // A consulta só está disponível após a migration de participantes.
        if (error.code !== "42703" && error.code !== "PGRST204") {
          console.warn("Não foi possível listar as atividades compartilhadas.");
        }
        return;
      }
      setAtividadesCompartilhadas((data ?? []).map(mapearAtividade));
    }
    void carregarCompartilhadas(perfil.userId);
    return () => { ativo = false; };
  }, [perfil, abrangenciaGlobalTeste]);

  useEffect(() => {
    if (!perfil) return;
    let ativo = true;
    void supabase.from("pontuacoes_missoes").select("referencia_id,referencia_tipo")
      .eq("user_id", perfil.userId).eq("missao_id", "exp-escuta")
      .in("referencia_tipo", ["entrevista_ouvir", "entrevista_ouvir_participante"])
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) return;
        setEntrevistasOuvirAprovadas([...new Set((data ?? []).map((item) => `${item.referencia_tipo}:${item.referencia_id}`))]);
      });
    void supabase.from("pontuacoes_missoes").select("referencia_id,referencia_tipo,missao_id")
      .eq("user_id", perfil.userId)
      .in("referencia_tipo", ["mapeamento_ambiente_participante", "mapeamento_suporte_participante"])
      .then(async ({ data, error }) => {
        if (!ativo || error) return;
        const [ambientes, suportes] = await Promise.all([
          supabase.from("mapeamentos_ambientes").select("id,status")
            .or(`conector_participante_id.eq.${perfil.userId},participantes_adicionais_ids.cs.{${perfil.userId}}`),
          supabase.from("mapeamentos_suportes").select("id,status")
            .or(`conector_participante_id.eq.${perfil.userId},participantes_adicionais_ids.cs.{${perfil.userId}}`),
        ]);
        if (!ativo) return;
        const aprovados = new Set([
          ...(ambientes.error ? [] : (ambientes.data ?? []).filter((item) => item.status === "aprovado").map((item) => `mapeamento-ambiente-${item.id}`)),
          ...(suportes.error ? [] : (suportes.data ?? []).filter((item) => item.status === "aprovado").map((item) => `mapeamento-suporte-${item.id}`)),
        ]);
        setPontuacoesRegistrosParticipante((data ?? []).filter((item) => aprovados.has(item.referencia_tipo === "mapeamento_ambiente_participante"
          ? `mapeamento-ambiente-${item.referencia_id}` : `mapeamento-suporte-${item.referencia_id}`)).map((item) => ({
          id: item.referencia_tipo === "mapeamento_ambiente_participante"
            ? `mapeamento-ambiente-${item.referencia_id}` : `mapeamento-suporte-${item.referencia_id}`,
          missaoId: item.missao_id,
          fonte: item.referencia_tipo === "mapeamento_ambiente_participante" ? "ambientes_inovacao" : "suportes_inovacao",
          titulo: "Registro compartilhado", descricao: "Pontuação por participação em registro aprovado.",
          data: "", local: "", atores: "", resultado: "", localizacao: "",
          statusValidacao: "aprovado", criadoEm: "",
        })));
      });
    void supabase.from("mapeamentos_suportes").select("id,municipio,tipo,status,criado_em")
      .eq("conector_id", perfil.userId).neq("status", "rascunho")
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) {
          if (error.code !== "42P01" && error.code !== "PGRST205" && error.code !== "PGRST204") {
            console.warn("Unable to load support mappings for mission progress.");
          }
          return;
        }
        setMapeamentosSuporte(perfil.demonstrativo === true ? [] : contribuicoesProgressoSuporte(data ?? []));
      });
    return () => { ativo = false; };
  }, [perfil]);

  const registrarAtividade = useCallback<MeuNucleoState["registrarAtividade"]>(async (dados, opcoes) => {
    if (!perfil || (!perfil.nucleoId && !abrangenciaGlobalTeste)) throw new Error("Este perfil não possui um Núcleo vinculado.");
    const participantesIds = [...(dados.conectorParticipanteId ? [dados.conectorParticipanteId] : []), ...(dados.participantesAdicionaisIds ?? [])];
    if (abrangenciaGlobalTeste && participantesIds.length) throw new Error("A conta de teste pode registrar atividades somente individualmente.");
    const problemaParticipacao = erroParticipantes({ forma: dados.formaRealizacao ?? "", participantesIds }, perfil.userId);
    if (problemaParticipacao) throw new Error(problemaParticipacao);
    if (!opcoes?.rascunho && !dados.observacoes.trim()) throw new Error("Preencha Observações Finais (Caderno de Campo) antes de salvar o registro.");
    if (!opcoes?.rascunho && !dados.evidenciasIds?.length) throw new Error("Anexe pelo menos uma evidência fotográfica antes de salvar o registro.");
    const relacionadas = missoesDaAtividade(dados.tipoId, dados.missaoId);
    const missaoSelecionada = dados.missaoId ? missaoTerritorialMap[dados.missaoId] : undefined;
    const fontesPermitidas = tipoAtividadeMap[dados.tipoId]?.fontes ?? [];
    if (perfil.perfil === "CONECTOR" && (!missaoSelecionada || !fontesPermitidas.includes(missaoSelecionada.fonteProgresso))) {
      throw new Error("Selecione uma missão válida e compatível antes de registrar a atividade.");
    }
    const missaoPrincipalId = dados.missaoId ?? relacionadas[0];
    const missaoPrincipal = missaoPrincipalId ? missaoTerritorialMap[missaoPrincipalId] : undefined;
    const status: StatusAtividade = opcoes?.rascunho ? "rascunho" : "em_validacao";
    const registro = {
      conector_id: perfil.userId,
      nucleo_id: perfil.nucleoId ?? null,
      tipo_id: dados.tipoId || "outro",
      missao_id: dados.missaoId ?? null,
      data: dados.data || new Date().toISOString().slice(0, 10),
      municipio: dados.municipio,
      local: dados.local,
      titulo: dados.titulo || "Rascunho",
      descricao: dados.descricao || "",
      atores: dados.atores,
      resultados: dados.resultados,
      observacoes: dados.observacoes,
      localizacao: dados.localizacao,
      evidencia_foto: dados.evidenciaFoto ?? null,
      evidencias_ids: dados.evidenciasIds ?? [],
      origem_dados_secundarios: dados.origemDadosSecundarios ?? false,
      forma_realizacao: dados.formaRealizacao ?? null,
      conector_participante_id: participantesIds[0] ?? null,
      participantes_adicionais_ids: participantesIds.slice(1),
      dados_especificos: dados.dadosEspecificos ?? {},
      evidencia_documento: dados.evidenciaDocumento ?? null,
      evidencia_link: dados.evidenciaLink ?? null,
      fonte_contribuicao: missaoPrincipal?.fonteProgresso ?? null,
      missoes_relacionadas: relacionadas,
      status,
      demonstrativo: perfil.demonstrativo || abrangenciaGlobalTeste,
    };
    const tabela = supabase.from("atividades_conectores");
    const gravacao = opcoes?.id
      ? tabela.update(registro).eq("id", opcoes.id).eq("conector_id", perfil.userId).in("status", ["rascunho", "ajustes_solicitados"])
      : tabela.insert(registro);
    const { data, error } = await gravacao.select("*").single();
    if (error || !data) {
      const mensagensParticipantes = [
        "Adicione ao menos um outro Conector à atividade.",
        "Uma atividade pode ter no máximo 5 Conectores participantes, incluindo quem cadastra.",
        "Selecione cada Conector uma única vez.",
        "Quem cadastra a atividade já participa dela. Selecione apenas os outros Conectores.",
        "Um dos participantes selecionados não está disponível.",
      ];
      throw new Error(mensagensParticipantes.find((mensagem) => error?.message.includes(mensagem)) ?? "Não foi possível registrar a atividade.");
    }
    const atividade = mapearAtividade(data);
    setAtividades((atual) => [atividade, ...atual.filter((item) => item.id !== atividade.id)]);
    return {
      atividade,
      missoesRelacionadas: relacionadas.map((id) => missaoTerritorialMap[id]).filter((m): m is NonNullable<typeof m> => Boolean(m)).map((m) => ({ id: m.id, titulo: m.titulo, icone: m.icone })),
    };
  }, [perfil, abrangenciaGlobalTeste]);

  const value = useMemo<MeuNucleoState | null>(() => {
    if (!perfil) return null;
    const registros: RegistroJornada[] = abrangenciaGlobalTeste ? [] : atividades.flatMap((a) => {
      if (a.demonstrativo === true || a.status === "rascunho") return [];
      const missaoId = a.missaoId ?? a.missoesRelacionadas[0];
      if (!missaoId || !a.fonteContribuicao) return [];
      return [{ id: `reg-${a.id}`, missaoId, fonte: a.fonteContribuicao, titulo: a.titulo, descricao: a.descricao, data: a.data, local: a.local, atores: a.atores, resultado: a.resultados, localizacao: a.localizacao, municipio: a.municipio || undefined, anexoNome: a.evidenciaFoto ?? a.evidenciaDocumento, statusValidacao: statusValidacaoDe(a.status), criadoEm: a.criadoEm }];
    });
    const entrevistasOuvir = entrevistasOuvirAprovadas.map((id) => ({ id: `ouvir:${id}`, missaoId: "exp-escuta", statusValidacao: "aprovado" as const, pontuavel: true }));
    const comoContribuicoes = (itens: readonly RegistroJornada[]) => itens.map((registro) => ({
      id: registro.id,
      missaoId: registro.missaoId,
      statusValidacao: registro.statusValidacao,
      pontuavel: registro.missaoId !== "exp-escuta",
    }));
    const missoes = calcularMissoes(abrangenciaGlobalTeste ? [] : [...comoContribuicoes([...registros, ...mapeamentosAmbienteAprovados, ...mapeamentosSuporte]), ...entrevistasOuvir]);
    const atividadesPessoais = [...new Map([...atividades, ...atividadesCompartilhadas].map((item) => [item.id, item])).values()];
    const registrosPessoais: RegistroJornada[] = abrangenciaGlobalTeste ? [] : atividadesPessoais.flatMap((atividade) => {
      if ((atividade.conectorId !== perfil.userId && atividade.conectorParticipanteId !== perfil.userId && !atividade.participantesAdicionaisIds?.includes(perfil.userId)) || atividade.demonstrativo || atividade.status === "rascunho") return [];
      const missaoId = atividade.missaoId ?? atividade.missoesRelacionadas[0];
      if (!missaoId || !atividade.fonteContribuicao) return [];
      return [{ id: `reg-${atividade.id}`, missaoId, fonte: atividade.fonteContribuicao,
        titulo: atividade.titulo, descricao: atividade.descricao, data: atividade.data,
        local: atividade.local, atores: atividade.atores, resultado: atividade.resultados,
        localizacao: atividade.localizacao, municipio: atividade.municipio || undefined,
        anexoNome: atividade.evidenciaFoto ?? atividade.evidenciaDocumento,
        statusValidacao: statusValidacaoDe(atividade.status), criadoEm: atividade.criadoEm }];
    });
    const perfilDemonstrativo = perfil.demonstrativo === true;
    const missoesPessoais = calcularMissoes(abrangenciaGlobalTeste || perfilDemonstrativo ? [] : [...comoContribuicoes([...registrosPessoais, ...mapeamentosAmbienteDoConector, ...mapeamentosSuporte, ...pontuacoesRegistrosParticipante]), ...entrevistasOuvir]);
    const pontosArticulacoesTerritoriais = (missoes.find((missao) => missao.id === missaoArticulacoesRealizadasId)?.registrosPontuaveis ?? 0)
      * (missoes.find((missao) => missao.id === missaoArticulacoesRealizadasId)?.pontuacao ?? 0);
    const atividadesArticulacoesAprovadasDoConector = new Set(atividadesPessoais.filter((atividade) =>
      (atividade.conectorId === perfil.userId || atividade.conectorParticipanteId === perfil.userId || atividade.participantesAdicionaisIds?.includes(perfil.userId)) && !atividade.demonstrativo
      && atividade.tipoId === "articulacoes_realizadas"
      && atividade.missaoId === missaoArticulacoesRealizadasId
      && atividade.status === "aprovada",
    ).map(({ id }) => id));
    const pontosArticulacoesDoConector = atividadesArticulacoesAprovadasDoConector.size
      * (missoesPessoais.find((missao) => missao.id === missaoArticulacoesRealizadasId)?.pontuacao ?? 0);
    const progressoPorDimensao = Object.fromEntries(ordemDimensoes.map((d) => {
      const feito = missoes.filter((m) => m.dimensao === d && m.metaTotal > 0).reduce((s, m) => s + m.progressoAtual, 0);
      const meta = metaTotalDimensao(d);
      return [d, meta > 0 ? Math.round((feito / meta) * 100) : 0];
    })) as Record<DimensaoId, number>;
    const contarPorFonte = (fonte?: FonteProgressoTerritorio) => fonte ? atividades.filter((atividade) =>
      !atividade.demonstrativo && atividade.status === "aprovada" && atividade.fonteContribuicao === fonte
      && (atividade.missaoId ?? atividade.missoesRelacionadas[0]),
    ).length : 0;
    const metaGeral = missoes.reduce((s, m) => s + m.metaTotal, 0);
    const feitoGeral = missoes.filter((m) => m.metaTotal > 0).reduce((s, m) => s + m.progressoAtual, 0);
    const individuais = atividades.filter((a) => a.conectorId === perfil.userId);
    return {
      nomeNucleoBanco,
      perfil,
      abrangenciaGlobalTeste,
      participante: { nome: perfil.nome, papel: perfil.perfil === "COORDENACAO" ? "Coordenação" : perfil.perfil === "ADMINISTRADOR" ? "Administrador" : "Conector Territorial", iniciais: iniciais(perfil.nome) },
      nucleoId: perfil.nucleoId ?? "",
      conectoresNucleo,
      atividades,
      atividadesCompartilhadas,
      registros,
      missoes,
      missoesPorDimensao: (d) => missoes.filter((m) => m.dimensao === d),
      missaoPorId: (id) => missoes.find((m) => m.id === id),
      progressoNucleo: metaGeral > 0 ? Math.round((feitoGeral / metaGeral) * 100) : 0,
      progressoPorDimensao,
      progressoPorMovimento: calcularProgressoPorMovimento(missoes),
      missoesPorMovimento: (mov) => missoesDoMovimento(missoes, mov),
      pontuacaoTotal: abrangenciaGlobalTeste ? 0 : somarPontuacao(missoes)
        - pontosArticulacoesTerritoriais
        + pontosArticulacoesDoConector,
      pontuacaoConector: abrangenciaGlobalTeste || perfilDemonstrativo ? 0 : somarPontuacao(missoesPessoais),
      missoesConcluidas: missoes.filter((m) => m.status === "concluida").length,
      missoesEmValidacao: missoes.filter((m) => m.status === "validacao").length,
      atividadesEmValidacao: atividades.filter((a) => a.status === "em_validacao").length,
      indicadoresTerritoriais: indicadoresNucleo.map((i) => ({ ...i, valor: contarPorFonte(i.fonte) })),
      indicadoresIndividuais: indicadoresIndividuais.map((i) => ({ ...i, valor: i.fonte ? individuais.filter((a) => a.fonteContribuicao === i.fonte && a.status === "aprovada").length : 0 })),
      registrarAtividade,
      atividadesCarregadas,
      mapeamentosAmbienteDoAutor,
      mapeamentosSuporteDoAutor: mapeamentosSuporte,
    };
  }, [abrangenciaGlobalTeste, atividades, atividadesCarregadas, atividadesCompartilhadas, conectoresNucleo, entrevistasOuvirAprovadas, mapeamentosAmbienteAprovados, mapeamentosAmbienteDoAutor, mapeamentosAmbienteDoConector, mapeamentosSuporte, nomeNucleoBanco, pontuacoesRegistrosParticipante, perfil, registrarAtividade]);

  if (carregando) return fallbackOnUnavailable ? children : <div className="topo-lines grid min-h-[60vh] place-items-center text-sm text-muted-foreground"><div className="text-center"><span className="mx-auto mb-3 block h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" /><p>Carregando sua Jornada…</p></div></div>;
  if (erro || !value) return fallbackOnUnavailable ? children : <div className="topo-lines min-h-[70vh] px-5 py-16"><div className="panel mx-auto max-w-md rounded-lg p-6 text-center"><h2 className="text-lg font-semibold">Acesso não disponível</h2><p className="mt-2 text-sm text-muted-foreground">{erro ?? "Este perfil não possui um Núcleo Territorial vinculado."}</p></div></div>;
  return <MeuNucleoContext.Provider value={value}>{children}</MeuNucleoContext.Provider>;
}
