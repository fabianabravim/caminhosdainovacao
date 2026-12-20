export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      atividades_conectores: {
        Row: {
          forma_realizacao: Database["public"]["Enums"]["forma_realizacao_atividade"] | null
          conector_participante_id: string | null
          participantes_adicionais_ids: string[]
          participantes_identificacao: Json | null
          atores: string
          conector_id: string
          created_at: string
          data: string
          demonstrativo: boolean
          dados_especificos: Json
          descricao: string
          evidencia_documento: string | null
          evidencia_foto: string | null
          evidencia_link: string | null
          evidencias_ids: string[] | null
          origem_dados_secundarios: boolean
          fonte_contribuicao: string | null
          id: string
          is_test: boolean
          local: string
          localizacao: string
          missao_id: string | null
          missoes_relacionadas: string[]
          municipio: string
          nucleo_id: string | null
          observacoes: string
          resultados: string
          status: string
          tipo_id: string
          titulo: string
          updated_at: string
        }
        Insert: {
          forma_realizacao?: Database["public"]["Enums"]["forma_realizacao_atividade"] | null
          conector_participante_id?: string | null
          participantes_adicionais_ids?: string[]
          participantes_identificacao?: Json | null
          atores?: string
          conector_id: string
          created_at?: string
          data: string
          demonstrativo?: boolean
          dados_especificos?: Json
          descricao: string
          evidencia_documento?: string | null
          evidencia_foto?: string | null
          evidencia_link?: string | null
          evidencias_ids?: string[] | null
          origem_dados_secundarios?: boolean
          fonte_contribuicao?: string | null
          id?: string
          is_test?: boolean
          local?: string
          localizacao?: string
          missao_id?: string | null
          missoes_relacionadas?: string[]
          municipio?: string
          nucleo_id: string | null
          observacoes?: string
          resultados?: string
          status?: string
          tipo_id: string
          titulo: string
          updated_at?: string
        }
        Update: {
          forma_realizacao?: Database["public"]["Enums"]["forma_realizacao_atividade"] | null
          conector_participante_id?: string | null
          participantes_adicionais_ids?: string[]
          participantes_identificacao?: Json | null
          atores?: string
          conector_id?: string
          created_at?: string
          data?: string
          demonstrativo?: boolean
          dados_especificos?: Json
          descricao?: string
          evidencia_documento?: string | null
          evidencia_foto?: string | null
          evidencia_link?: string | null
          evidencias_ids?: string[] | null
          origem_dados_secundarios?: boolean
          fonte_contribuicao?: string | null
          id?: string
          is_test?: boolean
          local?: string
          localizacao?: string
          missao_id?: string | null
          missoes_relacionadas?: string[]
          municipio?: string
          nucleo_id?: string | null
          observacoes?: string
          resultados?: string
          status?: string
          tipo_id?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "atividades_conectores_nucleo_id_fkey"
            columns: ["nucleo_id"]
            isOneToOne: false
            referencedRelation: "nucleos_territoriais"
            referencedColumns: ["id"]
          },
        ]
      }
      conectores_autorizados: {
        Row: {
          ativo: boolean
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          demonstrativo: boolean
          email: string
          global_test_scope: boolean
          id: string
          nome: string
          nucleo_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          demonstrativo?: boolean
          email: string
          global_test_scope?: boolean
          id?: string
          nome: string
          nucleo_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          demonstrativo?: boolean
          email?: string
          global_test_scope?: boolean
          id?: string
          nome?: string
          nucleo_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conectores_autorizados_nucleo_id_fkey"
            columns: ["nucleo_id"]
            isOneToOne: false
            referencedRelation: "nucleos_territoriais"
            referencedColumns: ["id"]
          },
        ]
      }
      nucleos_territoriais: {
        Row: {
          created_at: string
          demonstrativo: boolean
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          demonstrativo?: boolean
          id: string
          nome: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          demonstrativo?: boolean
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      perfis: {
        Row: {
          ativo: boolean
          created_at: string
          demonstrativo: boolean
          email: string
          nome: string
          nucleo_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          demonstrativo?: boolean
          email: string
          nome: string
          nucleo_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          demonstrativo?: boolean
          email?: string
          nome?: string
          nucleo_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfis_nucleo_id_fkey"
            columns: ["nucleo_id"]
            isOneToOne: false
            referencedRelation: "nucleos_territoriais"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      evidencias_fotograficas: {
        Row: {
          id: string
          autor_id: string
          caminho: string
          fonte: string
          pronta: boolean
          is_test: boolean
          atividade_id: string | null
          mapeamento_id: string | null
          criada_em: string
        }
        Insert: {
          id?: string
          autor_id: string
          fonte?: string
          pronta?: boolean
          is_test?: boolean
          atividade_id?: string | null
          mapeamento_id?: string | null
          criada_em?: string
        }
        Update: {
          pronta?: boolean
          is_test?: boolean
        }
        Relationships: []
      }
      mapeamentos_suportes: {
        Row: {
          id: string; conector_id: string; nucleo_id: string | null; conector_participante_id: string | null; participantes_adicionais_ids: string[]
          forma_realizacao: Database["public"]["Enums"]["forma_realizacao_atividade"]
          participantes_identificacao: Json; municipio: string | null; ano_referencia: number | null
          tipo: Database["public"]["Enums"]["tipo_suporte_mapeado"] | null
          status: "rascunho" | "em_validacao" | "ajustes_solicitados" | "aprovado"
          versao_atual: number; chave_cadastro: string; assinatura_envio: string | null; evidencias_ids: string[]
          criado_em: string; atualizado_em: string; enviado_em: string | null; is_test: boolean
        }
        Insert: never
        Update: never
        Relationships: []
      }
      respostas_mapeamento_suporte: {
        Row: { suporte_id: string; versao: number; versao_catalogo: number; respostas: Json; criada_em: string; is_test: boolean }
        Insert: never
        Update: never
        Relationships: []
      }
      revisoes_mapeamento_suporte: {
        Row: { suporte_id: string; versao: number; revisor_id: string; decisao: string; comentario: string; criada_em: string; is_test: boolean }
        Insert: never
        Update: never
        Relationships: []
      }
      mapeamentos_ambientes: {
        Row: {
          forma_realizacao: Database["public"]["Enums"]["forma_realizacao_atividade"] | null
          conector_participante_id: string | null
          participantes_adicionais_ids: string[]
          participantes_identificacao: Json | null
          approved_at: string | null
          evidencias_ids: string[] | null
          conector_id: string
          created_at: string
          id: string
          is_test: boolean
          municipio: string | null
          nome: string | null
          nucleo_id: string | null
          possivel_duplicado: boolean
          possivel_duplicado_de: string | null
          status: string
          submitted_at: string | null
          tipo: Database["public"]["Enums"]["tipo_ambiente_mapeado"] | null
          updated_at: string
          versao_atual: number
        }
        Insert: {
          forma_realizacao?: Database["public"]["Enums"]["forma_realizacao_atividade"] | null
          conector_participante_id?: string | null
          participantes_adicionais_ids?: string[]
          participantes_identificacao?: Json | null
          approved_at?: string | null
          evidencias_ids?: string[] | null
          conector_id: string
          created_at?: string
          id?: string
          is_test?: boolean
          municipio?: string | null
          nome?: string | null
          nucleo_id: string | null
          possivel_duplicado?: boolean
          possivel_duplicado_de?: string | null
          status?: string
          submitted_at?: string | null
          tipo?: Database["public"]["Enums"]["tipo_ambiente_mapeado"] | null
          updated_at?: string
          versao_atual?: number
        }
        Update: {
          forma_realizacao?: Database["public"]["Enums"]["forma_realizacao_atividade"] | null
          conector_participante_id?: string | null
          participantes_adicionais_ids?: string[]
          participantes_identificacao?: Json | null
          approved_at?: string | null
          evidencias_ids?: string[] | null
          conector_id?: string
          created_at?: string
          id?: string
          is_test?: boolean
          municipio?: string | null
          nome?: string | null
          nucleo_id?: string | null
          possivel_duplicado?: boolean
          possivel_duplicado_de?: string | null
          status?: string
          submitted_at?: string | null
          tipo?: Database["public"]["Enums"]["tipo_ambiente_mapeado"] | null
          updated_at?: string
          versao_atual?: number
        }
        Relationships: [
          {
            foreignKeyName: "mapeamentos_ambientes_nucleo_id_fkey"
            columns: ["nucleo_id"]
            isOneToOne: false
            referencedRelation: "nucleos_territoriais"
            referencedColumns: ["id"]
          },
        ]
      }
      respostas_mapeamento_ambiente: {
        Row: {
          created_at: string
          id: string
          is_test: boolean
          mapeamento_id: string
          respostas: Json
          versao: number
        }
        Insert: {
          created_at?: string
          id?: string
          mapeamento_id: string
          respostas: Json
          versao: number
        }
        Update: {
          created_at?: string
          id?: string
          mapeamento_id?: string
          respostas?: Json
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "respostas_mapeamento_ambiente_mapeamento_id_fkey"
            columns: ["mapeamento_id"]
            isOneToOne: false
            referencedRelation: "mapeamentos_ambientes"
            referencedColumns: ["id"]
          },
        ]
      }
      revisoes_mapeamento_ambiente: {
        Row: {
          comentario: string
          created_at: string
          decisao: string
          id: string
          is_test: boolean
          mapeamento_id: string
          revisor_id: string
        }
        Insert: {
          comentario?: string
          created_at?: string
          decisao: string
          id?: string
          mapeamento_id: string
          revisor_id: string
        }
        Update: {
          comentario?: string
          created_at?: string
          decisao?: string
          id?: string
          mapeamento_id?: string
          revisor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revisoes_mapeamento_ambiente_mapeamento_id_fkey"
            columns: ["mapeamento_id"]
            isOneToOne: false
            referencedRelation: "mapeamentos_ambientes"
            referencedColumns: ["id"]
          },
        ]
      }
      pontuacoes_missoes: {
        Row: {
          created_at: string
          id: string
          missao_id: string
          nucleo_id: string
          pontos: number
          referencia_id: string
          referencia_tipo: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          missao_id: string
          nucleo_id: string
          pontos: number
          referencia_id: string
          referencia_tipo: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          missao_id?: string
          nucleo_id?: string
          pontos?: number
          referencia_id?: string
          referencia_tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pontuacoes_missoes_nucleo_id_fkey"
            columns: ["nucleo_id"]
            isOneToOne: false
            referencedRelation: "nucleos_territoriais"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      salvar_mapeamento_suporte: {
        Args: {
          p_id: string | null; p_chave_cadastro: string; p_chave_operacao: string
          p_forma: Database["public"]["Enums"]["forma_realizacao_atividade"]; p_participantes: string[]
          p_tipo: Database["public"]["Enums"]["tipo_suporte_mapeado"] | null
          p_municipio: string | null; p_ano: number | null; p_respostas: Json
          p_versao_catalogo: number; p_evidencias: string[]; p_enviar: boolean; p_versao_esperada: number
        }
        Returns: string
      }
      revisar_mapeamento_suporte: {
        Args: { p_id: string; p_versao: number; p_aprovar: boolean; p_comentario: string }
        Returns: undefined
      }
      revisar_atividade_conector: {
        Args: { p_id: string; p_aprovar: boolean }
        Returns: undefined
      }
      revisar_mapeamento_ambiente: {
        Args: {
          p_id: string
          p_revisor_id: string
          p_aprovar: boolean
          p_comentario: string
        }
        Returns: undefined
      }
      reservar_evidencia_fotografica: {
        Args: { p_autor: string; p_fonte: string; p_id: string }
        Returns: string
      }
      listar_evidencias_fotograficas_expiradas: {
        Args: Record<PropertyKey, never>
        Returns: { id: string; caminho: string }[]
      }
      diretorio_participantes_atividade: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      salvar_mapeamento_ambiente: {
        Args: {
          p_id: string | null
          p_nome: string | null
          p_municipio: string | null
          p_tipo: Database["public"]["Enums"]["tipo_ambiente_mapeado"] | null
          p_respostas: Json
          p_enviar?: boolean
          p_evidencias?: string[]
          p_forma: Database["public"]["Enums"]["forma_realizacao_atividade"]
          p_participantes: string[]
          p_chave_cadastro: string
          p_chave_operacao: string
        }
        Returns: string
      }
    }
    Enums: {
      tipo_suporte_mapeado: "lei" | "programa" | "edital" | "orgao" | "evento" | "pesquisa" | "outros"
      forma_realizacao_atividade: "individual" | "dupla"
      app_role: "CONECTOR" | "COORDENACAO" | "ADMINISTRADOR"
      tipo_ambiente_mapeado:
        | "incubadora"
        | "aceleradora"
        | "parque_tecnologico"
        | "hub_inovacao"
        | "nit"
        | "outro"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      forma_realizacao_atividade: ["individual", "dupla"],
      app_role: ["CONECTOR", "COORDENACAO", "ADMINISTRADOR"],
      tipo_ambiente_mapeado: [
        "incubadora",
        "aceleradora",
        "parque_tecnologico",
        "hub_inovacao",
        "nit",
        "outro",
      ],
    },
  },
} as const
