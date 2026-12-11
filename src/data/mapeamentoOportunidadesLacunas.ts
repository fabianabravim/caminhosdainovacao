export const missaoMapeamentoOportunidadesId = "des-mapeamento-oportunidades";
export const missaoMapeamentoLacunasId = "des-mapeamento-lacunas";

export type TipoMapeamentoOportunidadesLacunas = "oportunidades" | "lacunas";
export type RespostasMapeamento = Record<string, string | string[]>;

export const areasOportunidade = [
  "Agroindústria e Agroalimentar",
  "Energias Renováveis e Transição Energética",
  "Biotecnologia e Saúde (incluindo biofármacos e dermocosméticos)",
  "Economia Criativa",
  "Tecnologias da Informação e Comunicação (TIC) e Economia Digital",
  "Economia Azul (maricultura, turismo náutico, portos)",
  "Tecnologias Verdes e Economia Circular",
  "Logística e Portuário",
  "Rochas Ornamentais e Metalmecânica",
  "Outro (especifique)",
] as const;

export const tiposInovacaoOportunidade = [
  "Inovação de Produto — introdução de um bem ou serviço novo ou significativamente melhorado.",
  "Inovação de Processo — implementação de um método de produção ou distribuição novo ou significativamente melhorado.",
  "Inovação Organizacional — implementação de um novo método organizacional nas práticas de negócios, na organização do local de trabalho ou nas relações externas.",
  "Inovação de Marketing — implementação de um novo método de marketing com mudanças significativas na concepção, embalagem, promoção ou precificação.",
  "Inovação Social — novas soluções que atendem a uma necessidade social de forma mais eficaz que as soluções existentes, gerando valor para a sociedade.",
  "Inovação em Modelo de Negócio — criação ou reinvenção de como uma organização cria, entrega e captura valor.",
] as const;

export const grausNovidadeOportunidade = [
  "Radical — algo inteiramente novo para o mercado capixaba, nacional ou mundial.",
  "Incremental — uma melhoria significativa em algo que já existe no mercado.",
  "Adaptação/Transferência — trazer para o contexto capixaba uma solução que já é aplicada com sucesso em outras regiões ou setores.",
] as const;

export const estagiosOportunidade = [
  "Ideia/Concepção — apenas um conceito inicial, sem validação.",
  "Pesquisa Básica/Aplicada — estudos e experimentos iniciais estão sendo realizados.",
  "Prova de Conceito (PoC) / Protótipo — já existe prova de que a ideia funciona em ambiente controlado.",
  "Validação em Ambiente Real (Piloto) — a solução está sendo testada em condições reais, com usuários.",
  "Solução Pronta para o Mercado — o produto/serviço/processo já está desenvolvido e validado, pronto para ser lançado ou licenciado.",
  "Em Escala — a inovação já está no mercado e sendo expandida.",
] as const;

export const atividadesOportunidade = [
  "Pesquisa de campo / Diagnóstico da demanda",
  "Revisão sistemática da literatura",
  "Experimentos em laboratório",
  "Desenvolvimento de protótipo ou software (MVP)",
  "Teste piloto com potenciais usuários",
  "Análise de viabilidade técnica e/ou econômica",
  "Busca ativa por parceiros ou clientes",
  "Registro de propriedade intelectual (patente, software, etc.)",
  "Nenhuma atividade prática foi iniciada ainda",
  "Outra (especifique)",
] as const;

export const atoresOportunidade = [
  "Universidades e Institutos de Pesquisa (ICTs)",
  "Empresas (grande, média ou pequena)",
  "Startups",
  "Governo Estadual",
  "Governo Municipal",
  "Sistema S (SENAI, SEBRAE, SESI, etc.)",
  "Federações e Associações Empresariais (ex.: FINDES)",
  "Cooperativas e Associações de Produtores",
  "Comunidades locais e organizações da sociedade civil",
  "Investidores e fundos de venture capital",
  "Outro (especifique)",
] as const;

export const parceriasOportunidade = [
  "Sim, com instituições capixabas.",
  "Sim, com instituições de fora do estado.",
  "Sim, com ambas.",
  "Não, mas estamos em processo de articulação.",
  "Não, ainda não buscamos parcerias.",
] as const;

export const apoiosOportunidade = [
  "FAPES (Fundação de Amparo à Pesquisa e Inovação do ES) — editais como o Nova Economia Capixaba.",
  "BANDES (Banco de Desenvolvimento do ES) — linhas de crédito para inovação (ex.: Inovacred).",
  "FINEP (Financiadora de Estudos e Projetos) — recursos federais para P&D e inovação.",
  "SEBRAE/ES — apoio a pequenos negócios e empreendedorismo.",
  "FINDES (Federação das Indústrias do ES) — programas como o Findeslab.",
  "SENAI/ES — serviços de tecnologia e inovação para a indústria.",
  "SECTI (Secretaria de Ciência, Tecnologia, Inovação e Educação Profissional) — programas como o SeedES e InovaES.",
  "CNPq — bolsas e fomento à pesquisa.",
  "Programas de aceleração (ex.: SeedES, Sementes do Rio Doce, HUBES+).",
  "Nenhuma instituição conhecida.",
  "Outra (especifique)",
] as const;

export const necessidadesOportunidade = [
  "Fomento financeiro (recursos não reembolsáveis, subvenção, editais).",
  "Crédito e investimento (financiamento, capital semente, venture capital).",
  "Infraestrutura e laboratórios (acesso a equipamentos, espaços de coworking, laboratórios).",
  "Conexão e networking (encontrar parceiros, clientes, mentores).",
  "Capacitação e mentoria (apoio em gestão, propriedade intelectual, modelo de negócio).",
  "Apoio técnico-científico (parceria com outros pesquisadores ou ICTs).",
  "Apoio regulatório e burocrático (auxílio com licenças, normas, patenteamento).",
] as const;

export const impactosOportunidade = [
  "Geração de emprego e renda",
  "Desenvolvimento regional (interiorização)",
  "Sustentabilidade ambiental",
  "Inclusão social",
  "Outro",
] as const;

export const dimensoesLacuna = [
  "Governança e Articulação: Falta de coordenação, fragmentação institucional, descontinuidade de políticas, baixa integração entre atores.",
  "Financiamento e Fomento: Dificuldade de acesso a recursos (editais, crédito, investimento), baixa captação de recursos federais, escassez de capital semente.",
  "Infraestrutura e Serviços Tecnológicos: Escassez de laboratórios, equipamentos desatualizados, ausência de espaços de prototipagem, serviços de metrologia e ensaios.",
  "Capital Humano e Formação: Dificuldade de formação, atração e, principalmente, retenção de mestres e doutores; desalinhamento entre formação acadêmica e demandas do mercado.",
  "Cultura e Educação para Inovação: Falta de estímulo ao empreendedorismo inovador desde a educação básica, aversão ao risco, baixa cultura de propriedade intelectual.",
  "Conexão Academia-Empresa-Sociedade: Baixa transferência de tecnologia, dificuldade de estabelecer parcerias de P&D, desconexão entre a pesquisa realizada e as necessidades produtivas locais.",
  "Acesso a Mercado e Escala: Dificuldade de inserção de soluções inovadoras no mercado, barreiras regulatórias, ausência de políticas de compras públicas para inovação.",
] as const;

export const recortesTerritoriaisLacuna = [
  "Estadual: Afeta todo o ES de forma homogênea.",
  "Concentrada na Grande Vitória: É mais crítica na região metropolitana.",
  "Concentrada no Interior: É mais crítica nas demais microrregiões",
  "Específica de um município/região: (especifique)",
] as const;

export const setoresLacuna = [
  "Agroindústria e Agroalimentar", "Energias Renováveis", "Biotecnologia e Saúde",
  "TIC e Economia Digital", "Rochas Ornamentais e Metalmecânica", "Economia Criativa",
  "Economia Azul", "Outro",
] as const;

export const atoresResponsaveisLacuna = [
  "Governo Estadual (SECTI, FAPES, BANDES)", "Governo Federal (FINEP, CNPq, BNDES)",
  "Universidades e ICTs", "Empresas privadas", "Sistema S (SEBRAE, SENAI, etc.)",
  "Federações e associações empresariais (FINDES, etc.)", "Prefeituras",
  "O próprio ecossistema como um todo (falta de articulação coletiva)", "Outro",
] as const;

export const atoresLiderancaLacuna = [
  "Governo do Estado (por meio de política pública específica)",
  "FAPES (via editais e programas direcionados)",
  "Universidades e ICTs (via reestruturação de currículos, extensão e parcerias)",
  "FINDES / Sistema S (via programas de capacitação e conexão)",
  "Empresas âncora (via encomenda tecnológica e P&D aberto)",
  "Um arranjo de governança do ecossistema (ex.: Comitê Gestor, MCI)",
  "Outro",
] as const;

export const impactosNegativosLacuna = [
  "Perda de talentos: pesquisadores e empreendedores deixam o estado.",
  "Baixa competitividade: empresas capixabas inovam menos que concorrentes de outros estados.",
  "Desperdício de potencial: pesquisas com alto potencial não chegam ao mercado.",
  "Concentração regional: o interior fica ainda mais distante dos polos de inovação.",
  "Dependência externa: o estado importa tecnologia que poderia desenvolver localmente.",
  "Descontinuidade: projetos promissores são interrompidos por falta de suporte.",
  "Outro",
] as const;

export const perguntasOportunidade = [
  { id: "informante", texto: "A informação foi trazida ao projeto por algum inovador? Se sim, registre nome, instituição (se houver) e contato." },
  { id: "area", texto: "Qual a área de atividade econômica da oportunidade?" },
  { id: "municipio", texto: "Em qual município a oportunidade de inovação está principalmente inserida ou tem maior potencial de aplicação?" },
  { id: "descricao", texto: "Descreva, de forma resumida, a oportunidade de inovação que você identifica." },
  { id: "tipo", texto: "Qual o tipo de inovação predominante nesta oportunidade? (classificação baseada no Manual de Oslo)" },
  { id: "novidade", texto: "Qual o grau de novidade da oportunidade?" },
  { id: "estagio", texto: "Em qual estágio de desenvolvimento a oportunidade se encontra?" },
  { id: "atividades", texto: "Quais atividades já foram realizadas para o desenvolvimento desta oportunidade?" },
  { id: "atores", texto: "Quais atores são (ou seriam) essenciais para transformar essa oportunidade em realidade?" },
  { id: "parceria", texto: "Já existe alguma parceria formalizada para o desenvolvimento desta oportunidade?" },
  { id: "apoios", texto: "Quais instituições ou programas de apoio você conhece e que poderiam apoiar esta oportunidade?" },
  { id: "necessidade", texto: "Qual é a principal necessidade de apoio para avançar com esta oportunidade?" },
  { id: "impactos", texto: "Qual o potencial de impacto desta oportunidade para o estado do ES?" },
  { id: "informacoes", texto: "Acrescente alguma informação que considere relevante sobre as oportunidades de inovação no ES." },
] as const;

export const perguntasLacuna = [
  { id: "informante", texto: "A informação foi trazida ao projeto por algum inovador? Se sim, registre nome, instituição (se houver) e contato." },
  { id: "descricao", texto: "Descreva, de forma objetiva, a principal lacuna (gargalo, barreira ou ausência) que você identifica no ecossistema de inovação do ES." },
  { id: "dimensao", texto: "A qual dimensão do ecossistema essa lacuna está mais diretamente relacionada?" },
  { id: "territorio", texto: "Esta lacuna é percebida de forma mais intensa em qual recorte territorial?" },
  { id: "setores", texto: "A lacuna afeta de forma desigual determinados setores econômicos?" },
  { id: "atores_responsaveis", texto: "Quais atores são os principais responsáveis por criar ou manter essa lacuna?" },
  { id: "atores_lideranca", texto: "Quais atores deveriam liderar a superação desta lacuna?" },
  { id: "impacto", texto: "Qual o principal impacto negativo que esta lacuna gera para o ecossistema capixaba?" },
  { id: "acao", texto: "Qual seria uma ação concreta e viável para começar a superar esta lacuna?" },
  { id: "iniciativas", texto: "Existe alguma iniciativa (em andamento ou passada) no ES que tentou endereçar esta lacuna?" },
  { id: "beneficio", texto: "Se esta lacuna fosse superada, qual seria o principal benefício para o Espírito Santo?" },
  { id: "informacoes", texto: "Acrescente informações que considere relevante sobre as lacunas à inovação no ES." },
] as const;

export const contextoLacunas = {
  objetivo: "Identificar, qualificar e priorizar as principais lacunas (gargalos, barreiras e ausências estruturais) que limitam o desenvolvimento da inovação no estado, mapeando sua dimensão, abrangência territorial e os atores responsáveis por sua superação.",
  orientacao: "Sua percepção é fundamental para construir um retrato fiel dos desafios capixabas. Não há respostas certas ou erradas. Considere sua experiência e observação cotidiana na pesquisa Caminhos da Inovação.",
  dicaDescricao: 'Procure ser específico. Por exemplo, em vez de "falta de recursos", indique "dificuldade de acesso a editais de subvenção econômica por empresas de médio porte".',
} as const;

export function validarRespostasMapeamento(tipo: TipoMapeamentoOportunidadesLacunas, respostas: RespostasMapeamento) {
  const faltando = (id: string) => !String(respostas[id] ?? "").trim();
  const listaVazia = (id: string) => !Array.isArray(respostas[id]) || (respostas[id] as string[]).length === 0;
  if (faltando("informante")) return "Informe se a informação foi trazida por um inovador.";
  if (respostas["informante"] === "sim" && (faltando("informante_nome") || faltando("informante_contato"))) return "Preencha nome e contato do inovador que trouxe a informação.";
  if (tipo === "oportunidades") {
    for (const id of ["area", "municipio", "descricao", "tipo", "novidade", "estagio", "parceria", "necessidade"]) {
      if (faltando(id)) return "Preencha todos os campos obrigatórios da oportunidade.";
    }
    if (respostas["area"] === "Outro (especifique)" && faltando("area_outro")) return "Especifique a outra área econômica.";
    if (listaVazia("atividades")) return "Selecione as atividades já realizadas, incluindo a opção de nenhuma atividade quando aplicável.";
    if (listaVazia("atores") || listaVazia("apoios") || listaVazia("impactos")) return "Selecione as opções aplicáveis ao mapeamento.";
    const atores = Array.isArray(respostas["atores"]) ? respostas["atores"] as string[] : [];
    const impactos = Array.isArray(respostas["impactos"]) ? respostas["impactos"] as string[] : [];
    const atividades = Array.isArray(respostas["atividades"]) ? respostas["atividades"] as string[] : [];
    const apoios = Array.isArray(respostas["apoios"]) ? respostas["apoios"] as string[] : [];
    if (atores.includes("Outro (especifique)") && faltando("atores_outro")) return "Especifique outro ator.";
    if (impactos.includes("Outro") && faltando("impacto_outro")) return "Especifique outro impacto.";
    if (atividades.includes("Outra (especifique)") && faltando("atividades_outro")) return "Especifique outra atividade realizada.";
    if (apoios.includes("Outra (especifique)") && faltando("apoios_outro")) return "Especifique outra instituição ou programa de apoio.";
    return undefined;
  }
  for (const id of ["descricao", "dimensao", "territorio", "setores_transversal", "acao", "iniciativas", "beneficio"]) {
    if (faltando(id)) return "Preencha todos os campos obrigatórios da lacuna.";
  }
  if (respostas["territorio"] === recortesTerritoriaisLacuna[3] && faltando("territorio_especificacao")) return "Especifique o município ou a região da lacuna.";
  if (String(respostas["setores_transversal"] ?? "").startsWith("Sim") && listaVazia("setores")) return "Selecione os setores econômicos afetados.";
  const setores = Array.isArray(respostas["setores"]) ? respostas["setores"] as string[] : [];
  const responsaveis = Array.isArray(respostas["atores_responsaveis"]) ? respostas["atores_responsaveis"] as string[] : [];
  const liderancas = Array.isArray(respostas["atores_lideranca"]) ? respostas["atores_lideranca"] as string[] : [];
  if (String(respostas["setores_transversal"] ?? "").startsWith("Sim") && setores.includes("Outro") && faltando("setores_outro")) return "Especifique outro setor afetado.";
  if (responsaveis.includes("Outro") && faltando("atores_responsaveis_outro")) return "Especifique outro ator responsável.";
  if (liderancas.includes("Outro") && faltando("atores_lideranca_outro")) return "Especifique outro ator para liderar a solução.";
  if (respostas["impacto"] === "Outro" && faltando("impacto_outro")) return "Especifique outro impacto negativo.";
  if (listaVazia("atores_responsaveis") || listaVazia("atores_lideranca") || faltando("impacto")) return "Informe os atores relacionados e o principal impacto negativo.";
  return undefined;
}
