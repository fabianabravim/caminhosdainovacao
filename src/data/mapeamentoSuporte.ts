import type { RegistroJornada } from "@/types";

/** Transcrição do instrumento de Mapeamento de Suportes à Inovação, páginas 1–9. */
export const versaoCatalogoSuporte = 1;

export const tiposSuporte = [
  { id: "lei", rotulo: "Lei" },
  { id: "programa", rotulo: "Programa de Inovação" },
  { id: "edital", rotulo: "Edital de Fomento" },
  { id: "orgao", rotulo: "Órgão Público" },
  { id: "evento", rotulo: "Feiras e Eventos" },
  { id: "pesquisa", rotulo: "Pesquisa" },
  { id: "outros", rotulo: "Outros" },
] as const;

export type TipoSuporte = (typeof tiposSuporte)[number]["id"];

export interface RegistroProgressoSuporte {
  id: string;
  municipio: string | null;
  tipo: string | null;
  status: "rascunho" | "em_validacao" | "ajustes_solicitados" | "aprovado";
  criado_em: string;
}

type Opcao = string | { rotulo: string; complemento: string };
type Modalidade = "unica" | "multipla";
export type PerguntaSuporte = { id: string; enunciado: string } & (
  | { tipo: "texto"; campos: readonly string[] }
  | { tipo: "escolha"; modalidade: Modalidade; opcoes: readonly Opcao[] }
);

export type RespostaSuporte = string[] | { indice: number; complemento: string }[];
export type RespostasSuporte = Record<string, RespostaSuporte>;
export const missaoSuporteId = "rec-mapeamento-suporte";

export function contribuicoesProgressoSuporte(registros: readonly RegistroProgressoSuporte[]): RegistroJornada[] {
  return registros.flatMap((registro) => {
    const { id, status, municipio, tipo, criado_em } = registro;
    if (status === "rascunho") return [];
    return [{
      id: "mapeamento-suporte-" + id,
      missaoId: missaoSuporteId,
      fonte: "suportes_inovacao",
      titulo: tipo ?? "Suporte à inovação",
      descricao: "Mapeamento de suporte.",
      data: criado_em,
      local: "",
      atores: "",
      resultado: "",
      localizacao: "",
      municipio: municipio ?? undefined,
      statusValidacao: status,
      criadoEm: criado_em,
    }];
  });
}

function texto(id: string, enunciado: string, ...campos: string[]): PerguntaSuporte {
  return { id, enunciado, tipo: "texto", campos };
}

function escolha(id: string, enunciado: string, modalidade: Modalidade, ...opcoes: Opcao[]): PerguntaSuporte {
  return { id, enunciado, tipo: "escolha", modalidade, opcoes };
}

const detalhar = (rotulo: string, complemento = "Especifique"): Opcao => ({ rotulo, complemento });

export const identificacaoSuporte = {
  instrucao: "Preencher campos abertos com o máximo de detalhe possível.",
  municipio: "Município:",
  ano: "Ano de referência da informação (ano em que o suporte foi criado, executado ou ocorreu):",
  tipo: "Tipo de suporte (marque apenas um):",
  objetivo: "Qual o principal objetivo declarado desse suporte?",
  publicoAlvo: escolha("publicoAlvo", "Qual o público-alvo prioritário?", "multipla",
    "Empresas", "Startups", "ICTs/Universidades", "Governo", "Sociedade civil",
    "Público interno de um órgão", detalhar("Outro:")),
};

export const orientacoesEspecificasSuporte: Partial<Record<TipoSuporte, string>> = {
  programa: "Perguntas sobre a estrutura, operação e resultados de programas governamentais ou institucionais de inovação.",
  edital: "Perguntas sobre chamadas públicas para financiamento de atividades de inovação.",
};

export const perguntasPorTipoDeSuporte = {
  lei: [
    texto("numeroAno", "Qual o número e o ano da lei (ou do instrumento normativo equivalente, como decreto ou resolução)?", "Número/Ano:"),
    escolha("abrangencia", "A lei trata especificamente de inovação ou é uma lei mais ampla (ex.: Lei Orgânica, Código Tributário) que contém dispositivos sobre inovação?", "unica",
      "Específica de inovação", "Dispositivos em lei mais ampla", "Ambas as situações"),
    escolha("instrumentos", "Quais instrumentos de incentivo a lei prevê?", "multipla",
      "Incentivos fiscais (tributários)", "Subvenção econômica", "Fomento", "Compras públicas de inovação",
      "Criação de ambiente regulatório experimental (sandbox)", detalhar("Outros:")),
  ],
  programa: [
    texto("nome", "Qual o nome oficial do programa?"),
    texto("gestao", "Qual o órgão ou entidade responsável pela gestão do programa?"),
    texto("anoInicio", "Qual o ano de início do programa?"),
    escolha("politica", "O programa está vinculado a alguma política ou plano superior (ex.: Plano Municipal de Inovação ou Plano Estadual de Inovação)?", "unica",
      detalhar("Sim (qual?):", "Qual?"), "Não", "Não sei informar"),
    escolha("linhasAcao", "Quais são as principais linhas de ação do programa?", "multipla",
      "Capacitação e qualificação", "Apoio à criação de ambientes de inovação (hubs, incubadoras, laboratórios)",
      "Fomento direto a projetos (bolsas, fomento)", "Articulação de ecossistema (networking, eventos, governança)",
      "Modernização de serviços", detalhar("Outras:")),
    escolha("avaliacao", "Existe avaliação formal de resultados do programa?", "unica",
      "Sim, com indicadores de desempenho", "Sim, apenas relatórios descritivos", "Não", "Não sei informar"),
    escolha("encerramento", "O programa já foi descontinuado ou está em fase de encerramento?", "unica",
      "Sim", "Não", "Não sei informar"),
  ],
  edital: [
    texto("nomeNumero", "Qual o nome ou número do edital?"),
    texto("financiadora", "Qual a instituição financiadora (ex.: FAPES, MCI, Prefeitura ou entidade privada)?"),
    texto("valor", "Qual o valor total dos recursos disponibilizados pelo edital?"),
    escolha("modalidade", "Qual a modalidade dos recursos?", "unica",
      "Fomento", "Financiamento reembolsável", "Bolsa", "Premiação", detalhar("Misto:")),
    texto("propostas", "Quantas propostas foram submetidas e quantas foram aprovadas?", "Submetidas:", "Aprovadas:"),
    escolha("perfilAprovados", "Qual o perfil predominante dos proponentes aprovados?", "unica",
      "Micro e pequenas empresas", "ICTs/Universidades", "Startups", "Governamental", detalhar("Outro:")),
  ],
  orgao: [
    texto("nomeSigla", "Qual o nome e a sigla do órgão ou unidade administrativa?"),
    escolha("natureza", "Qual a natureza jurídica do órgão?", "unica",
      "Administração direta (secretaria, departamento, coordenadoria)", "Autarquia ou fundação",
      "Empresa pública ou sociedade de economia mista", detalhar("Outro:")),
    texto("anoCriacao", "Qual o ano de criação da estrutura de inovação dentro do órgão?"),
    escolha("hierarquia", "Qual a posição hierárquica da unidade de inovação?", "unica",
      "Unidade de nível superior (ex.: secretaria, diretoria)", "Unidade subordinada a outra secretaria/diretoria",
      "Grupo de trabalho ou comissão temporária", detalhar("Outro:")),
    escolha("competencias", "Quais são as principais competências formalmente atribuídas à unidade?", "multipla",
      "Formulação de políticas de inovação", "Gestão de programas e editais", "Articulação com ICTs e empresas",
      "Fomento à cultura de inovação interna", "Gestão de propriedade intelectual", detalhar("Outras:")),
    escolha("conselho", "O Município possui Conselho de Ciência, Tecnologia e Inovação?", "unica",
      "Sim", "Não", "Parcialmente"),
  ],
  evento: [
    texto("nome", "Qual o nome do evento?"),
    escolha("periodicidade", "Qual a periodicidade?", "unica",
      "Única edição", "Anual", "Semestral", detalhar("Outra:")),
    escolha("financiamento", "Qual a principal fonte de financiamento?", "unica",
      "Recursos públicos", "Patrocínio privado", "Inscrições", "Misto", detalhar("Outro:")),
    escolha("publicoEvento", "Qual o público alvo do evento?", "multipla",
      "Empreendedores", "Estudantes", "Gestores Públicos", "Instituições de Ensino e Pesquisa", detalhar("Outro:")),
  ],
  pesquisa: [
    texto("tituloTema", "Qual o título ou tema central da pesquisa?"),
    texto("instituicao", "Qual a instituição executora (Ex: universidade, ICT, centro de pesquisa)?"),
    escolha("grupo", "A pesquisa está vinculada a um grupo de pesquisa formalmente cadastrado (ex.: CNPq)?", "unica",
      "Sim", "Não", "Não sei informar"),
    escolha("financiamento", "Qual a principal fonte de financiamento da pesquisa?", "unica",
      detalhar("Edital de fomento governamental(qual?):", "Qual?"), "Recursos próprios da instituição",
      "Parceria com empresa privada", detalhar("Outra:")),
    escolha("produto", "A pesquisa gerou algum produto, processo ou patente?", "unica",
      detalhar("Sim (qual?):", "Qual?"), "Não", "Em andamento"),
    escolha("producao", "A pesquisa deu origem a alguma publicação, patente ou outro indicador de produção?", "unica",
      detalhar("Sim (favor especificar o tipo e a quantidade):", "Especifique o tipo e a quantidade"),
      "Não", "Não sei informar"),
  ],
  outros: [
    texto("tipo", "Especifique o tipo de suporte:"),
    texto("objetivo", "Descreva o objetivo e o funcionamento do suporte:"),
    texto("responsavel", "Qual o órgão ou entidade responsável?"),
    texto("ano", "Qual o ano de início ou de referência?"),
    texto("resultados", "Quais foram os principais resultados ou entregas observados?"),
  ],
} satisfies Record<TipoSuporte, PerguntaSuporte[]>;

