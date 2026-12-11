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

export function validarArticulacao(categoria: string, respostas: Record<string, unknown>) {
  if (!categoriasArticulacao.includes(categoria as CategoriaArticulacao)) return "Selecione uma categoria de atividade.";
  if (!lerPesquisadores(respostas["pesquisadores"]).length) return "Selecione ao menos um pesquisador do projeto que participou da atividade.";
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
