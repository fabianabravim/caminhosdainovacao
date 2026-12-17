import {
  Activity,
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  Map,
  MapPinned,
  Users,
  Workflow,
  Trophy,
  type LucideIcon,
} from "lucide-react";

export type ItemMenuCoordenacaoId =
  | "visao-geral" | "nucleos" | "conectores" | "ranking" | "ambientes" | "atividades"
  | "central-aprovacoes" | "desempenho" | "mapa-nucleos" | "relatorios"
  | "historico" | "historico-analises";

export type TipoItemMenuCoordenacao = "rota" | "secao" | "em-breve";
export type ItemMenuCoordenacao = {
  id: ItemMenuCoordenacaoId;
  tipo: TipoItemMenuCoordenacao;
  rotulo: string;
  rotuloAtalho?: string;
  destino: string | null;
  tituloPagina: string;
  tituloAba: string;
  Icon: LucideIcon;
  grupo: "Gestão da rede" | "Operação" | "Resultados" | "Histórico";
  secaoId?: string;
  abaCentral?: string;
  estado?: "em breve";
  contadorAprovacoes?: boolean;
};

export const tituloAbaCoordenacao = (titulo: string) => `${titulo} — Coordenação`;

/** Fonte única de rótulos, destinos e títulos da navegação da Coordenação. */
export const ITENS_MENU_COORDENACAO: readonly ItemMenuCoordenacao[] = [
  { id: "visao-geral", tipo: "secao", rotulo: "Visão geral", destino: "/coordenacao#visao-geral", tituloPagina: "Visão geral", tituloAba: tituloAbaCoordenacao("Visão geral"), Icon: LayoutDashboard, grupo: "Gestão da rede", secaoId: "visao-geral" },
  { id: "nucleos", tipo: "secao", rotulo: "Núcleos", destino: "/coordenacao#nucleos", tituloPagina: "Visão geral", tituloAba: tituloAbaCoordenacao("Visão geral"), Icon: MapPinned, grupo: "Gestão da rede", secaoId: "nucleos" },
  { id: "conectores", tipo: "secao", rotulo: "Conectores", destino: "/coordenacao#conectores", tituloPagina: "Visão geral", tituloAba: tituloAbaCoordenacao("Visão geral"), Icon: Users, grupo: "Gestão da rede", secaoId: "conectores" },
  { id: "ranking", tipo: "rota", rotulo: "Ranking", destino: "/coordenacao/ranking", tituloPagina: "Ranking", tituloAba: tituloAbaCoordenacao("Ranking"), Icon: Trophy, grupo: "Gestão da rede" },
  { id: "ambientes", tipo: "rota", rotulo: "Ambientes", destino: "/admin-mapeamentos?aba=ambientes", tituloPagina: "Central de aprovações", tituloAba: tituloAbaCoordenacao("Central de aprovações"), Icon: Workflow, grupo: "Operação" },
  { id: "atividades", tipo: "secao", rotulo: "Atividades e iniciativas", destino: "/coordenacao?tipo=atividades#atividades", tituloPagina: "Visão geral", tituloAba: tituloAbaCoordenacao("Visão geral"), Icon: Activity, grupo: "Operação", secaoId: "atividades", abaCentral: "Atividades e iniciativas" },
  { id: "central-aprovacoes", tipo: "rota", rotulo: "Central de aprovações", rotuloAtalho: "Aprovações", destino: "/admin-mapeamentos", tituloPagina: "Central de aprovações", tituloAba: tituloAbaCoordenacao("Central de aprovações"), Icon: ClipboardCheck, grupo: "Operação", contadorAprovacoes: true },
  { id: "desempenho", tipo: "secao", rotulo: "Pontuação e desempenho", destino: "/coordenacao#desempenho", tituloPagina: "Visão geral", tituloAba: tituloAbaCoordenacao("Visão geral"), Icon: BarChart3, grupo: "Resultados", secaoId: "desempenho" },
  { id: "mapa-nucleos", tipo: "rota", rotulo: "Mapa dos Núcleos", destino: "/mapa", tituloPagina: "Mapa dos Núcleos", tituloAba: tituloAbaCoordenacao("Mapa dos Núcleos"), Icon: Map, grupo: "Resultados" },
  { id: "relatorios", tipo: "em-breve", rotulo: "Indicadores e relatórios", destino: null, tituloPagina: "Indicadores e relatórios", tituloAba: tituloAbaCoordenacao("Indicadores e relatórios"), Icon: FileText, grupo: "Resultados", estado: "em breve" },
  { id: "historico", tipo: "secao", rotulo: "Histórico recente", destino: "/coordenacao#historico", tituloPagina: "Visão geral", tituloAba: tituloAbaCoordenacao("Visão geral"), Icon: History, grupo: "Histórico", secaoId: "historico" },
  { id: "historico-analises", tipo: "secao", rotulo: "Histórico de análises", destino: "/coordenacao#auditoria", tituloPagina: "Visão geral", tituloAba: tituloAbaCoordenacao("Visão geral"), Icon: ClipboardList, grupo: "Histórico", secaoId: "auditoria" },
];

export const itemMenuCoordenacaoPorId = (id: ItemMenuCoordenacaoId) =>
  ITENS_MENU_COORDENACAO.find((item) => item.id === id)!;

export const itemMenuCoordenacaoPorSecao = (secaoId: string) =>
  ITENS_MENU_COORDENACAO.find((item) => item.secaoId === secaoId) ?? itemMenuCoordenacaoPorId("visao-geral");
