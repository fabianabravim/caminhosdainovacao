export type DimensaoId = "explorar" | "conectar" | "descobrir" | "transformar";

export interface Dimensao {
  id: DimensaoId;
  nome: string;
  icone: string;
  descricao: string;
  colorVar: string;
}

export interface Nucleo {
  id: string;
  nome: string;
  /** Composição aprovada; ausência não implica relação municipal vazia. */
  municipios?: readonly string[];
  /** Vocações econômicas documentadas para o núcleo. */
  vocoes?: readonly string[];
  /** Potencialidades documentadas para o núcleo. */
  potencialidades?: readonly string[];
  /** Referência documental das vocações e potencialidades cadastradas. */
  fonteTerritorial?: string;
  regiao: string;
  x: number;
  y: number;
  progresso: number;
  atores: number;
  escutas: number;
  conexoes: number;
  inovacoes: number;
  nivel: string;
  pontos: number;
  destaque?: string;
  labelDx?: number;
  labelDy?: number;
  labelAnchor?: "start" | "end";
}

export interface Conexao {
  de: string;
  para: string;
  intensidade: number;
  colaborativa?: boolean;
  titulo?: string;
}

export interface Descoberta {
  id: string;
  titulo: string;
  resumo: string;
  historia: string;
  nucleo: string;
  autor: string;
  data: string;
  imagem: string;
  dimensao: DimensaoId;
}
