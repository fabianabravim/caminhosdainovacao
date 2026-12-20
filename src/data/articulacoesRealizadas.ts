import type { AtividadeRegistrada, DadosAtividade } from "@/types";
import { conhecidosParticipantesDeRegistro, idsDaSelecao, selecaoInicial, selecaoParticipantesDeRegistro, type IdentificacaoConector, type SelecaoParticipantes } from "@/lib/participantesAtividade";

export const missaoArticulacoesRealizadasId = "tra-articulacoes-realizadas";

export const categoriasArticulacao = ["Logística", "Reunião", "Divulgação em meios de comunicação / Artigo científico", "Participação em feiras e eventos", "Outros"] as const;
export type CategoriaArticulacao = typeof categoriasArticulacao[number];

export const titulosArticulacao: Record<CategoriaArticulacao, readonly string[]> = {
  [categoriasArticulacao[0]]: ["Apoio logístico a evento", "Apoio logístico a reunião", "Apoio institucional", "Outro tipo de apoio logístico"],
  [categoriasArticulacao[1]]: ["Reunião institucional", "Reunião de articulação", "Reunião técnica", "Reunião de planejamento", "Outro tipo de reunião"],
  [categoriasArticulacao[2]]: ["Publicação em jornal", "Publicação em portal de notícias", "Entrevista em rádio", "Entrevista em televisão", "Publicação em rede social", "Publicação em revista", "Artigo científico", "Outra publicação"],
  [categoriasArticulacao[3]]: ["Participação em feira", "Organização de feira ou evento", "Participação como palestrante", "Participação como expositor", "Participação como avaliador", "Participação como visitante", "Outro tipo de participação"],
  [categoriasArticulacao[4]]: [],
};

export const meiosDivulgacao = ["Jornal impresso", "Portal/website", "Rádio", "TV", "Redes sociais", "Revista", "Outro"] as const;
export const tiposParticipacaoEvento = ["Expositor", "Palestrante", "Ouvinte", "Organizador", "Avaliador", "Outro"] as const;

export type CampoArticulacao = {
  id: string;
  label: string;
  tipo?: "texto" | "longo" | "data" | "municipio" | "email" | "opcoes";
  opcoes?: readonly string[];
  condicao?: { campo: string; valor: string };
};

export const camposArticulacao: Record<CategoriaArticulacao, readonly CampoArticulacao[]> = {
  "Logística": [
    { id: "descricao_apoio_logistico", label: "Descrição do apoio logístico (recursos envolvidos)", tipo: "longo" },
    { id: "instituicao_apoio", label: "Instituição que prestou apoio" },
    { id: "responsavel_nome", label: "Nome do responsável pelo apoio logístico pela instituição cedente" },
    { id: "responsavel_instituicao", label: "Instituição do responsável" },
    { id: "responsavel_setor", label: "Setor do responsável" },
    { id: "responsavel_contato", label: "Contato (e-mail/telefone) do responsável" },
    { id: "atividade_apoiada", label: "Atividade realizada com o apoio" },
    { id: "assuntos_objetivos", label: "Assuntos/objetivos vinculados à atividade", tipo: "longo" },
    { id: "observacoes_cessao", label: "Observações relevantes para a cessão do apoio", tipo: "longo" },
  ],
  "Reunião": [
    { id: "data", label: "Data da reunião", tipo: "data" },
    { id: "municipio", label: "Município", tipo: "municipio" },
    { id: "modalidade", label: "Local/modalidade", tipo: "opcoes", opcoes: ["Presencial", "Virtual"] },
    { id: "local_presencial", label: "Local da reunião", condicao: { campo: "modalidade", valor: "Presencial" } },
    { id: "plataforma_virtual", label: "Plataforma utilizada", condicao: { campo: "modalidade", valor: "Virtual" } },
    { id: "assuntos_abordados", label: "Assuntos abordados (itens discutidos)", tipo: "longo" },
    { id: "instituicoes_participantes", label: "Instituições participantes", tipo: "longo" },
    { id: "organizador_nome", label: "Nome do organizador/coordenador da reunião" },
    { id: "organizador_instituicao", label: "Instituição do organizador/coordenador" },
    { id: "organizador_contato", label: "Contato do organizador/coordenador (e-mail/telefone)" },
    { id: "participantes", label: "Participantes (nome, instituição e contato)", tipo: "longo" },
    { id: "deliberacoes", label: "Deliberações ou encaminhamentos gerados", tipo: "longo" },
  ],
  "Divulgação em meios de comunicação / Artigo científico": [
    { id: "data", label: "Data da divulgação/publicação", tipo: "data" },
    { id: "meio", label: "Meio de comunicação", tipo: "opcoes", opcoes: meiosDivulgacao },
    { id: "veiculo", label: "Nome do veículo/portal/perfil" },
    { id: "titulo_publicacao", label: "Título da matéria/publicação" },
    { id: "assuntos_divulgacao", label: "Assuntos abordados na divulgação", tipo: "longo" },
    { id: "instituicoes_mencionadas", label: "Instituições mencionadas ou participantes da ação", tipo: "longo" },
    { id: "responsavel_nome", label: "Nome do organizador/responsável pela ação de divulgação" },
    { id: "responsavel_instituicao", label: "Instituição do organizador/responsável" },
    { id: "responsavel_contato", label: "Contato do organizador/responsável (e-mail/telefone)" },
    { id: "link_publicacao", label: "Link ou forma de acesso à publicação", tipo: "longo" },
  ],
  "Participação em feiras e eventos": [
    { id: "data", label: "Data do evento", tipo: "data" },
    { id: "municipio", label: "Município do evento", tipo: "municipio" },
    { id: "nome_evento", label: "Nome do evento" },
    { id: "tipo_participacao", label: "Tipo de participação", tipo: "opcoes", opcoes: tiposParticipacaoEvento },
    { id: "assuntos_evento", label: "Assuntos abordados/tema do evento", tipo: "longo" },
    { id: "instituicoes_evento", label: "Instituições participantes do evento (organizadoras, expositoras, parceiras)", tipo: "longo" },
    { id: "organizador_nome", label: "Nome/instituição do organizador do evento" },
    { id: "organizador_contato", label: "Contato do organizador (e-mail/telefone)" },
    { id: "descricao_estande", label: "Descrição do estande", tipo: "longo", condicao: { campo: "tipo_participacao", valor: "Expositor" } },
    { id: "materiais_apresentados", label: "Materiais apresentados", tipo: "longo", condicao: { campo: "tipo_participacao", valor: "Expositor" } },
    { id: "publico_estimado", label: "Público estimado", tipo: "texto", condicao: { campo: "tipo_participacao", valor: "Expositor" } },
    { id: "contatos_gerados", label: "Contatos gerados (parceiros, clientes, pesquisadores)", tipo: "longo" },
  ],
  "Outros": [
    { id: "data", label: "Data da atividade", tipo: "data" },
    { id: "municipio", label: "Município", tipo: "municipio" },
    { id: "descricao_detalhada", label: "Descrição detalhada da atividade", tipo: "longo" },
    { id: "assuntos_objetivos", label: "Assuntos/objetivos abordados", tipo: "longo" },
  ],
};

export const rotulosPesquisadores = "Quais pesquisadores do projeto participaram da atividade?";

export type PesquisadorArticulacao = {
  id: string;
  nome: string;
  nucleo: string;
  tipo?: "perfil" | "autorizacao" | "historico";
};

export function lerPesquisadores(valor: unknown): PesquisadorArticulacao[] {
  if (Array.isArray(valor)) {
    return valor.flatMap((item, indice) => {
      if (typeof item === "string" && item.trim()) {
        try {
          const analisado: unknown = JSON.parse(item);
          const candidato = analisado && typeof analisado === "object" && !Array.isArray(analisado) ? analisado as Record<string, unknown> : null;
          if (candidato && typeof candidato["id"] === "string" && typeof candidato["nome"] === "string" && typeof candidato["nucleo"] === "string") {
            return [{
              id: candidato["id"], nome: candidato["nome"], nucleo: candidato["nucleo"],
              tipo: candidato["tipo"] === "autorizacao" ? "autorizacao" : "perfil",
            }];
          }
        } catch { /* Valores legados eram nomes simples. */ }
        return [{ id: `historico-${indice}-${item}`, nome: item.trim(), nucleo: "", tipo: "historico" as const }];
      }
      if (item && typeof item === "object") {
        const candidato = item as Record<string, unknown>;
        if (typeof candidato["id"] === "string" && typeof candidato["nome"] === "string" && typeof candidato["nucleo"] === "string") {
          return [{
            id: candidato["id"],
            nome: candidato["nome"],
            nucleo: candidato["nucleo"],
            tipo: candidato["tipo"] === "autorizacao" ? "autorizacao" : candidato["tipo"] === "historico" ? "historico" : "perfil",
          }];
        }
      }
      return [];
    });
  }
  if (typeof valor === "string" && valor.trim()) {
    return valor.split(/[;,\n]+/).map((nome, indice) => nome.trim()).filter(Boolean)
      .map((nome, indice) => ({ id: `historico-${indice}-${nome}`, nome, nucleo: "", tipo: "historico" as const }));
  }
  return [];
}

export function rotuloPesquisador(pesquisador: Pick<PesquisadorArticulacao, "nome" | "nucleo">) {
  return pesquisador.nucleo ? `${pesquisador.nome} — Núcleo ${pesquisador.nucleo}` : pesquisador.nome;
}

export function tituloExigeEspecificacao(titulo: string) {
  return /\b(outro|outra)\b/i.test(titulo);
}

export function obterTituloArticulacao(categoria: string, respostas: Record<string, unknown>) {
  const titulo = String(respostas["titulo_atividade"] ?? "").trim();
  if (tituloExigeEspecificacao(titulo)) {
    return String(respostas["titulo_personalizado"] ?? "").trim();
  }
  return titulo;
}

/** Os participantes são validados por `erroParticipantes`; Individual não exige outros Conectores. */
export function validarArticulacao(categoria: string, respostas: Record<string, unknown>) {
  if (!categoriasArticulacao.includes(categoria as CategoriaArticulacao)) return "Selecione uma categoria de atividade.";
  const titulo = String(respostas["titulo_atividade"] ?? "").trim();
  if (!titulo) return "Informe o título da atividade.";
  if (categoria !== categoriasArticulacao[4]) {
    const opcoes = titulosArticulacao[categoria as CategoriaArticulacao];
    if (!opcoes.includes(titulo)) return "Selecione um título válido para a categoria.";
    if (tituloExigeEspecificacao(titulo) && !String(respostas["titulo_personalizado"] ?? "").trim()) {
      return "Especifique o título da atividade.";
    }
  }
  return undefined;
}

type RespostasArticulacao = Record<string, string | string[]>;

function textoResposta(respostas: RespostasArticulacao, id: string) {
  return typeof respostas[id] === "string" ? respostas[id] as string : "";
}

/** Pesquisadores antigos que podem virar participantes: perfis com ID, exceto o próprio autor. */
export function pesquisadoresSelecionaveis(valor: unknown, autorId: string) {
  const vistos = new Set<string>();
  return lerPesquisadores(valor).filter((pesquisador) => {
    if (pesquisador.tipo !== "perfil" || pesquisador.id === autorId || vistos.has(pesquisador.id)) return false;
    vistos.add(pesquisador.id);
    return true;
  });
}

/**
 * Entradas antigas que não podem virar participantes (nomes livres ou autorizações
 * ainda sem perfil) ficam preservadas exatamente como foram gravadas.
 */
export function pesquisadoresPreservados(valor: unknown): string[] {
  const itens: unknown[] = Array.isArray(valor)
    ? valor
    : typeof valor === "string" && valor.trim() ? valor.split(/[;,\n]+/).map((nome) => nome.trim()).filter(Boolean) : [];
  return itens.flatMap((item) => {
    const bruto = typeof item === "string" ? item : item && typeof item === "object" ? JSON.stringify(item) : null;
    if (!bruto?.trim()) return [];
    const [lido] = lerPesquisadores([item]);
    return lido && lido.tipo !== "perfil" ? [bruto] : [];
  });
}

/**
 * Forma e participantes ao reabrir um registro: as colunas oficiais têm prioridade;
 * registros antigos sem forma pré-selecionam os pesquisadores como "Com outros Conectores".
 */
export function selecaoParticipantesArticulacao(rascunho: AtividadeRegistrada | undefined, autorId: string): SelecaoParticipantes {
  if (!rascunho) return { ...selecaoInicial, participantesIds: [] };
  if (rascunho.formaRealizacao) {
    return selecaoParticipantesDeRegistro(rascunho.formaRealizacao, rascunho.participantesIdentificacao, rascunho.conectorParticipanteId, rascunho.participantesAdicionaisIds, autorId);
  }
  const ids = pesquisadoresSelecionaveis(rascunho.dadosEspecificos?.["pesquisadores"], autorId).map(({ id }) => id);
  return ids.length ? { forma: "dupla", participantesIds: ids } : { ...selecaoInicial, participantesIds: [] };
}

/** Nomes já conhecidos dos participantes do registro (snapshot oficial e pesquisadores antigos). */
export function conhecidosParticipantesArticulacao(rascunho: AtividadeRegistrada | undefined): IdentificacaoConector[] {
  if (!rascunho) return [];
  const todos = [
    ...conhecidosParticipantesDeRegistro(rascunho.participantesIdentificacao),
    ...lerPesquisadores(rascunho.dadosEspecificos?.["pesquisadores"])
      .filter(({ tipo }) => tipo === "perfil")
      .map(({ id, nome, nucleo }) => ({ id, nome, nucleo })),
  ];
  return [...new Map(todos.map((conector) => [conector.id, conector] as const)).values()];
}

/** Mantém `pesquisadores` no formato JSON atual ({ id, nome, nucleo, tipo }) com os participantes selecionados. */
export function montarPesquisadoresArticulacao(selecao: SelecaoParticipantes, conhecidos: readonly IdentificacaoConector[], anteriores: unknown): string[] {
  const existentes = lerPesquisadores(anteriores).filter(({ tipo }) => tipo === "perfil");
  const ids = selecao.forma === "dupla" ? idsDaSelecao(selecao) : [];
  const selecionados = ids.flatMap((id) => {
    const existente = existentes.find((pesquisador) => pesquisador.id === id);
    if (existente) return [JSON.stringify({ id: existente.id, nome: existente.nome, nucleo: existente.nucleo, tipo: existente.tipo })];
    const conhecido = conhecidos.find((conector) => conector.id === id);
    return conhecido ? [JSON.stringify({ id: conhecido.id, nome: conhecido.nome, nucleo: conhecido.nucleo, tipo: "perfil" })] : [];
  });
  return [...selecionados, ...pesquisadoresPreservados(anteriores)];
}

/** Payload único de Articulações Realizadas enviado a `registrarAtividade`. */
export function montarDadosArticulacao({ respostas, evidenciasIds, participantes, conhecidos, dataPadrao }: {
  respostas: RespostasArticulacao;
  evidenciasIds: string[];
  participantes: SelecaoParticipantes;
  conhecidos: readonly IdentificacaoConector[];
  dataPadrao?: string | undefined;
}): DadosAtividade {
  const pesquisadores = montarPesquisadoresArticulacao(participantes, conhecidos, respostas["pesquisadores"]);
  const dados: RespostasArticulacao = { ...respostas, pesquisadores };
  const categoriaAtual = textoResposta(dados, "categoria") as CategoriaArticulacao;
  const municipio = textoResposta(dados, "municipio");
  const data = textoResposta(dados, "data") || dataPadrao || new Date().toISOString().slice(0, 10);
  const tituloAtividade = obterTituloArticulacao(categoriaAtual, dados);
  const descricao = textoResposta(dados, "descricao_apoio_logistico") || textoResposta(dados, "assuntos_abordados") || textoResposta(dados, "assuntos_divulgacao") || textoResposta(dados, "assuntos_evento") || textoResposta(dados, "descricao_detalhada") || `Registro de ${categoriaAtual}`;
  const ids = participantes.forma === "dupla" ? idsDaSelecao(participantes) : [];
  return {
    tipoId: "articulacoes_realizadas", missaoId: missaoArticulacoesRealizadasId, dadosEspecificos: dados,
    data, municipio, local: textoResposta(dados, "local_presencial") || textoResposta(dados, "plataforma_virtual"),
    titulo: categoriaAtual ? `${categoriaAtual}: ${tituloAtividade || categoriaAtual}`.slice(0, 500) : "Rascunho",
    descricao: categoriaAtual ? descricao : "",
    atores: lerPesquisadores(pesquisadores).map(rotuloPesquisador).join("; "),
    resultados: textoResposta(dados, "deliberacoes") || textoResposta(dados, "contatos_gerados"),
    observacoes: textoResposta(dados, "cadernoCampo"),
    localizacao: "", evidenciasIds,
    formaRealizacao: participantes.forma || null,
    conectorParticipanteId: ids[0] ?? null,
    participantesAdicionaisIds: ids.slice(1),
  };
}
