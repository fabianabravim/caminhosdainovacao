import { createContext, useContext } from "react";
import type { MovimentoId } from "@/data/movimentos";
import type {
  AtividadeRegistrada,
  DadosAtividade,
  DimensaoId,
  IndicadorConfig,
  MissaoTerritorialCalculada,
  RegistroJornada,
  Conector,
  PerfilConector,
} from "@/types";

/** Resultado devolvido ao registrar uma atividade. */
export interface ResultadoRegistro {
  atividade: AtividadeRegistrada;
  missoesRelacionadas: { id: string; titulo: string; icone: string }[];
}

export interface MeuNucleoState {
  perfil: PerfilConector;
  abrangenciaGlobalTeste: boolean;
  nomeNucleoBanco?: string | null;
  participante: { nome: string; papel: string; iniciais: string };
  nucleoId: string;
  conectoresNucleo: Conector[];
  atividades: AtividadeRegistrada[];
  atividadesCompartilhadas: AtividadeRegistrada[];
  registros: RegistroJornada[];
  missoes: MissaoTerritorialCalculada[];
  missoesPorDimensao: (d: DimensaoId) => MissaoTerritorialCalculada[];
  missaoPorId: (id: string) => MissaoTerritorialCalculada | undefined;
  /** Progresso territorial do Núcleo, em % das metas das missões ativas. */
  progressoNucleo: number;
  progressoPorDimensao: Record<DimensaoId, number>;
  /** Progresso pelos movimentos oficiais (Reconhecer, Ouvir, Traduzir, Articular). */
  progressoPorMovimento: Record<MovimentoId, number>;
  missoesPorMovimento: (m: MovimentoId) => MissaoTerritorialCalculada[];
  pontuacaoTotal: number;
  /** Pontuação individual do Conector autenticado, pelas mesmas regras de aprovação e XP. */
  pontuacaoConector: number;
  missoesConcluidas: number;
  missoesEmValidacao: number;
  atividadesEmValidacao: number;
  indicadoresTerritoriais: (IndicadorConfig & { valor: number })[];
  indicadoresIndividuais: (IndicadorConfig & { valor: number })[];
  /** Registra a atividade e devolve o que ela poderá alimentar. */
  /** Consulta inicial de atividades concluída (opcional para mocks de teste). */
  atividadesCarregadas?: boolean;
  /** Ambientes enviados pelo próprio autor (sem rascunhos e sem demonstrativos). */
  mapeamentosAmbienteDoAutor?: RegistroJornada[];
  /** Suportes enviados pelo próprio autor (sem rascunhos e sem demonstrativos). */
  mapeamentosSuporteDoAutor?: RegistroJornada[];
  registrarAtividade: (dados: DadosAtividade, opcoes?: { rascunho?: boolean; id?: string | undefined }) => Promise<ResultadoRegistro>;
}

export const MeuNucleoContext = createContext<MeuNucleoState | null>(null);

export function useMeuNucleo() {
  const ctx = useContext(MeuNucleoContext);
  if (!ctx) throw new Error("useMeuNucleo precisa estar dentro de MeuNucleoProvider");
  return ctx;
}

export function useMeuNucleoOpcional() {
  return useContext(MeuNucleoContext);
}
