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
import { calcularMissoes, reconciliarPontuacaoHistorica, somarPontuacao } from "@/data/pontuacao";
import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { contribuicoesProgressoSuporte, missaoSuporteId } from "@/data/mapeamentoSuporte";
import { MeuNucleoContext, type MeuNucleoState } from "@/context/meuNucleoBase";
import { supabase } from "@/integrations/supabase/client";
import { vincularPerfilAutorizado } from "@/lib/acesso.functions";
import { consultarAcessoMapeamento } from "@/lib/mapeamentoAmbiente.functions";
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
  id: string; conector_id: string; nucleo_id: string; tipo_id: string; missao_id: string | null;
  data: string; municipio: string; local: string; titulo: string; descricao: string; atores: string;
  resultados: string; observacoes: string; localizacao: string; evidencia_foto: string | null;
  evidencia_documento: string | null; evidencia_link: string | null; fonte_contribuicao: string | null;
  missoes_relacionadas: string[]; status: string; created_at: string; demonstrativo: boolean;
  evidencias_ids: string[] | null; origem_dados_secundarios: boolean;
  forma_realizacao: "individual" | "dupla" | null; conector_participante_id: string | null;
  participantes_identificacao: unknown; dados_especificos?: Json | null;
}): AtividadeRegistrada {
  return {
    id: row.id,
    demonstrativo: row.demonstrativo,
    conectorId: row.conector_id,
    nucleoId: row.nucleo_id,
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
    participantesIdentificacao: row.participantes_identificacao,
    dadosEspecificos: mapearDadosEspecificos(row.dados_especificos),
    fonteContribuicao: (row.fonte_contribuicao as FonteProgressoTerritorio | null) ?? undefined,
    missoesRelacionadas: row.missoes_relacionadas,
    status: row.status as StatusAtividade,
    criadoEm: row.created_at,
  };
}

export function MeuNucleoProvider({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<PerfilConector | null>(null);
  const [conectoresNucleo, setConectoresNucleo] = useState<Conector[]>([]);
  const [atividades, setAtividades] = useState<AtividadeRegistrada[]>([]);
  const [atividadesCompartilhadas, setAtividadesCompartilhadas] = useState<AtividadeRegistrada[]>([]);
  const [mapeamentosAmbienteAprovados, setMapeamentosAmbienteAprovados] = useState<RegistroJornada[]>([]);
  const [mapeamentosSuporte, setMapeamentosSuporte] = useState<RegistroJornada[]>([]);
  const [pontosSuporteHistoricos, setPontosSuporteHistoricos] = useState(0);
  const [pontosEntrevistasOuvir, setPontosEntrevistasOuvir] = useState(0);
  const [carregando, setCarregando] = useState(true);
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
      const equipe = nucleoDoPerfil
        ? supabase.from("perfis").select("user_id,nome,email,nucleo_id,ativo,demonstrativo").eq("nucleo_id", nucleoDoPerfil).eq("ativo", true)
        : Promise.resolve({ data: [], error: null });
      const consultaAtividades = supabase.from("atividades_conectores").select("*");
      const registros = nucleoDoPerfil
        ? consultaAtividades.eq("nucleo_id", nucleoDoPerfil)
        : perfil?.perfil === "CONECTOR" ? consultaAtividades.eq("nucleo_id", "__sem_nucleo__") : consultaAtividades;
      const consultaAmbientes = supabase.from("mapeamentos_ambientes")
        .select("id,conector_id,nome,municipio,status,created_at,approved_at").neq("status", "rascunho");
      const ambientesAprovados = nucleoDoPerfil
        ? consultaAmbientes.eq("nucleo_id", nucleoDoPerfil)
        : perfil?.perfil === "CONECTOR" ? consultaAmbientes.eq("nucleo_id", "__sem_nucleo__") : consultaAmbientes;
      const [equipeResult, atividadesResult, ambientesResult] = await Promise.allSettled([
        equipe,
        registros.order("created_at", { ascending: false }),
        ambientesAprovados,
      ]);
      if (!ativo) return;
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
          const carregadas = (atividadesResult.value.data ?? []).map(mapearAtividade);
          const idsLocais = new Set(atuais.map(({ id }) => id));
          return [...atuais, ...carregadas.filter(({ id }) => !idsLocais.has(id))];
        });
      } else {
        console.warn("Não foi possível carregar as atividades do Núcleo.");
      }
      if (ambientesResult.status === "fulfilled" && !ambientesResult.value.error) {
        setMapeamentosAmbienteAprovados((ambientesResult.value.data ?? []).map((ambiente) => ({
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
        })));
      } else {
        const codigo = ambientesResult.status === "fulfilled" ? ambientesResult.value.error?.code : undefined;
        if (codigo !== "42P01" && codigo !== "PGRST205" && codigo !== "PGRST204") {
          console.warn("Não foi possível carregar os ambientes aprovados para o progresso da missão.");
        }
      }
    }
    void carregarNucleo();
    return () => { ativo = false; };
  }, [nucleoDoPerfil, perfil?.perfil]);

  useEffect(() => {
    if (perfil?.perfil !== "CONECTOR") return;
    let ativo = true;
    async function carregarCompartilhadas(userId: string) {
      const { data, error } = await supabase.from("atividades_conectores").select("*")
        .eq("conector_participante_id", userId).neq("status", "rascunho").order("created_at", { ascending: false });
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
  }, [perfil]);

  useEffect(() => {
    if (!perfil) return;
    let ativo = true;
    void supabase.from("pontuacoes_missoes").select("pontos")
      .eq("user_id", perfil.userId).eq("missao_id", missaoSuporteId)
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) return;
        setPontosSuporteHistoricos((data ?? []).reduce((total, item) => total + item.pontos, 0));
      });
    void supabase.from("pontuacoes_missoes").select("pontos")
      .eq("user_id", perfil.userId).eq("missao_id", "exp-escuta").eq("referencia_tipo", "entrevista_ouvir")
      .then(({ data, error }) => {
        if (!ativo) return;
        if (error) return;
        setPontosEntrevistasOuvir((data ?? []).reduce((total, item) => total + item.pontos, 0));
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
        setMapeamentosSuporte(contribuicoesProgressoSuporte(data ?? []));
      });
    return () => { ativo = false; };
  }, [perfil]);

  const registrarAtividade = useCallback<MeuNucleoState["registrarAtividade"]>(async (dados, opcoes) => {
    if (!perfil?.nucleoId) throw new Error("Este perfil não possui um Núcleo vinculado.");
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
      nucleo_id: perfil.nucleoId,
      tipo_id: dados.tipoId,
      missao_id: dados.missaoId ?? null,
      data: dados.data,
      municipio: dados.municipio,
      local: dados.local,
      titulo: dados.titulo,
      descricao: dados.descricao,
      atores: dados.atores,
      resultados: dados.resultados,
      observacoes: dados.observacoes,
      localizacao: dados.localizacao,
      evidencia_foto: dados.evidenciaFoto ?? null,
      evidencias_ids: dados.evidenciasIds ?? [],
      origem_dados_secundarios: dados.origemDadosSecundarios ?? false,
      forma_realizacao: dados.formaRealizacao ?? null,
      conector_participante_id: dados.conectorParticipanteId ?? null,
      dados_especificos: dados.dadosEspecificos ?? {},
      evidencia_documento: dados.evidenciaDocumento ?? null,
      evidencia_link: dados.evidenciaLink ?? null,
      fonte_contribuicao: missaoPrincipal?.fonteProgresso ?? null,
      missoes_relacionadas: relacionadas,
      status,
      demonstrativo: perfil.demonstrativo,
    };
    const tabela = supabase.from("atividades_conectores");
    const gravacao = opcoes?.id
      ? tabela.update(registro).eq("id", opcoes.id).eq("conector_id", perfil.userId).in("status", ["rascunho", "ajustes_solicitados"])
      : tabela.insert(registro);
    const { data, error } = await gravacao.select("*").single();
    if (error || !data) throw new Error("Não foi possível registrar a atividade.");
    const atividade = mapearAtividade(data);
    setAtividades((atual) => [atividade, ...atual.filter((item) => item.id !== atividade.id)]);
    return {
      atividade,
      missoesRelacionadas: relacionadas.map((id) => missaoTerritorialMap[id]).filter((m): m is NonNullable<typeof m> => Boolean(m)).map((m) => ({ id: m.id, titulo: m.titulo, icone: m.icone })),
    };
  }, [perfil]);

  const value = useMemo<MeuNucleoState | null>(() => {
    if (!perfil) return null;
    const registros: RegistroJornada[] = atividades.flatMap((a) => {
      if (a.status === "rascunho") return [];
      const missaoId = a.missaoId ?? a.missoesRelacionadas[0];
      if (!missaoId || !a.fonteContribuicao) return [];
      return [{ id: `reg-${a.id}`, missaoId, fonte: a.fonteContribuicao, titulo: a.titulo, descricao: a.descricao, data: a.data, local: a.local, atores: a.atores, resultado: a.resultados, localizacao: a.localizacao, municipio: a.municipio || undefined, anexoNome: a.evidenciaFoto ?? a.evidenciaDocumento, statusValidacao: statusValidacaoDe(a.status), criadoEm: a.criadoEm }];
    });
    const missoes = calcularMissoes([...registros, ...mapeamentosAmbienteAprovados, ...mapeamentosSuporte]);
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
    const missaoSuporteCalculada = missoes.find((m) => m.id === missaoSuporteId);
    const pontosSuporteCalculados = (missaoSuporteCalculada?.progressoAtual ?? 0)
      * (missaoSuporteCalculada?.pontuacao ?? 0);
    const missaoArticulacoesCalculada = missoes.find((m) => m.id === missaoArticulacoesRealizadasId);
    const pontosArticulacoesTerritoriais = (missaoArticulacoesCalculada?.progressoAtual ?? 0)
      * (missaoArticulacoesCalculada?.pontuacao ?? 0);
    const atividadesArticulacoesAprovadasDoConector = new Set(atividades.filter((atividade) =>
      !atividade.demonstrativo && atividade.conectorId === perfil.userId
      && atividade.tipoId === "articulacoes_realizadas"
      && atividade.missaoId === missaoArticulacoesRealizadasId
      && atividade.status === "aprovada",
    ).map(({ id }) => id));
    const pontosArticulacoesDoConector = atividadesArticulacoesAprovadasDoConector.size
      * (missaoArticulacoesCalculada?.pontuacao ?? 0);
    return {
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
      pontuacaoTotal: somarPontuacao(missoes)
        - pontosSuporteCalculados
        + reconciliarPontuacaoHistorica(pontosSuporteCalculados, pontosSuporteHistoricos)
        - pontosArticulacoesTerritoriais
        + pontosArticulacoesDoConector
        + pontosEntrevistasOuvir,
      missoesConcluidas: missoes.filter((m) => m.status === "concluida").length,
      missoesEmValidacao: missoes.filter((m) => m.status === "validacao").length,
      atividadesEmValidacao: atividades.filter((a) => a.status === "em_validacao").length,
      indicadoresTerritoriais: indicadoresNucleo.map((i) => ({ ...i, valor: contarPorFonte(i.fonte) })),
      indicadoresIndividuais: indicadoresIndividuais.map((i) => ({ ...i, valor: i.fonte ? individuais.filter((a) => a.fonteContribuicao === i.fonte && a.status === "aprovada").length : 0 })),
      registrarAtividade,
    };
  }, [abrangenciaGlobalTeste, atividades, atividadesCompartilhadas, conectoresNucleo, mapeamentosAmbienteAprovados, mapeamentosSuporte, perfil, pontosEntrevistasOuvir, pontosSuporteHistoricos, registrarAtividade]);

  if (carregando) return <div className="topo-lines grid min-h-[60vh] place-items-center text-sm text-muted-foreground"><div className="text-center"><span className="mx-auto mb-3 block h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" /><p>Carregando sua Jornada…</p></div></div>;
  if (erro || !value) return <div className="topo-lines min-h-[70vh] px-5 py-16"><div className="panel mx-auto max-w-md rounded-lg p-6 text-center"><h2 className="text-lg font-semibold">Acesso não disponível</h2><p className="mt-2 text-sm text-muted-foreground">{erro ?? "Este perfil não possui um Núcleo Territorial vinculado."}</p></div></div>;
  return <MeuNucleoContext.Provider value={value}>{children}</MeuNucleoContext.Provider>;
}
