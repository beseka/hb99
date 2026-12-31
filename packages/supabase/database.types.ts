export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  api: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_report: {
        Args: { p_report: string; p_days?: number; p_term?: string; p_page?: number }
        Returns: Json
      }
      create_board: { Args: { p_payload: Json; p_replace_existing?: boolean }; Returns: Json }
      delete_archive: { Args: { p_board_id: string }; Returns: Json }
      get_archives: { Args: Record<never, never>; Returns: Json }
      get_board: { Args: { p_board_id?: string }; Returns: Json }
      pull_changes: { Args: { p_since?: string }; Returns: Json }
      push_changes: { Args: { p_changes: Json }; Returns: Json }
      restore_archive: { Args: { p_board_id: string }; Returns: Json }
      set_log: {
        Args: {
          p_action_id: string
          p_client_updated_at?: string
          p_day: string
          p_done: boolean
          p_today?: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      action_logs: {
        Row: {
          action_id: string
          client_updated_at: string
          created_at: string
          done: boolean
          log_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_id: string
          client_updated_at?: string
          created_at?: string
          done?: boolean
          log_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_id?: string
          client_updated_at?: string
          created_at?: string
          done?: boolean
          log_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'action_logs_action_id_user_id_fkey'
            columns: ['action_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'actions'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      actions: {
        Row: {
          board_id: string
          branch_id: string
          client_updated_at: string
          created_at: string
          id: string
          mode: Database['public']['Enums']['plan_mode']
          name: string
          note: string
          added_on: string | null
          position: number
          repeats: number
          updated_at: string
          user_id: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          board_id: string
          branch_id: string
          client_updated_at?: string
          created_at?: string
          id?: string
          mode?: Database['public']['Enums']['plan_mode']
          name?: string
          note?: string
          added_on?: string | null
          position: number
          repeats?: number
          updated_at?: string
          user_id: string
          weekdays?: number[]
        }
        Update: {
          board_id?: string
          branch_id?: string
          client_updated_at?: string
          created_at?: string
          id?: string
          mode?: Database['public']['Enums']['plan_mode']
          name?: string
          note?: string
          added_on?: string | null
          position?: number
          repeats?: number
          updated_at?: string
          user_id?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: 'actions_branch_id_user_id_board_id_fkey'
            columns: ['branch_id', 'user_id', 'board_id']
            isOneToOne: false
            referencedRelation: 'branches'
            referencedColumns: ['id', 'user_id', 'board_id']
          },
        ]
      }
      boards: {
        Row: {
          client_updated_at: string
          color: number
          created_at: string
          deleted_at: string | null
          archived: boolean
          start_date: string
          end_date: string
          icon: number
          id: string
          name: string
          note: string
          template_index: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_updated_at?: string
          color?: number
          created_at?: string
          deleted_at?: string | null
          archived?: boolean
          start_date?: string
          end_date?: string
          icon?: number
          id?: string
          name?: string
          note?: string
          template_index?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          client_updated_at?: string
          color?: number
          created_at?: string
          deleted_at?: string | null
          archived?: boolean
          start_date?: string
          end_date?: string
          icon?: number
          id?: string
          name?: string
          note?: string
          template_index?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          board_id: string
          client_updated_at: string
          created_at: string
          id: string
          name: string
          note: string
          position: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board_id: string
          client_updated_at?: string
          created_at?: string
          id?: string
          name?: string
          note?: string
          position: number
          updated_at?: string
          user_id: string
        }
        Update: {
          board_id?: string
          client_updated_at?: string
          created_at?: string
          id?: string
          name?: string
          note?: string
          position?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'branches_board_id_user_id_fkey'
            columns: ['board_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'boards'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      plans: {
        Row: {
          created_at: string
          id: string
          max_boards: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          max_boards: number
        }
        Update: {
          created_at?: string
          id?: string
          max_boards?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          appearance: Database['public']['Enums']['appearance']
          avatar_path: string
          client_updated_at: string
          created_at: string
          display_name: string
          id: string
          motion: boolean
          timezone: string
          updated_at: string
          week_starts_monday: boolean
        }
        ComputedFields: never
        Insert: {
          appearance?: Database['public']['Enums']['appearance']
          avatar_path?: string
          client_updated_at?: string
          created_at?: string
          display_name?: string
          id: string
          motion?: boolean
          timezone?: string
          updated_at?: string
          week_starts_monday?: boolean
        }
        Update: {
          appearance?: Database['public']['Enums']['appearance']
          avatar_path?: string
          client_updated_at?: string
          created_at?: string
          display_name?: string
          id?: string
          motion?: boolean
          timezone?: string
          updated_at?: string
          week_starts_monday?: boolean
        }
        Relationships: []
      }
      reminder_deliveries: {
        Row: {
          kind: Database['public']['Enums']['reminder_kind']
          local_date: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kind: Database['public']['Enums']['reminder_kind']
          local_date: string
          sent_at?: string
          user_id: string
        }
        Update: {
          kind?: Database['public']['Enums']['reminder_kind']
          local_date?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reminder_settings: {
        Row: {
          client_updated_at: string
          created_at: string
          daily_enabled: boolean
          daily_time: string
          updated_at: string
          user_id: string
          weekly_summary: boolean
        }
        ComputedFields: never
        Insert: {
          client_updated_at?: string
          created_at?: string
          daily_enabled?: boolean
          daily_time?: string
          updated_at?: string
          user_id: string
          weekly_summary?: boolean
        }
        Update: {
          client_updated_at?: string
          created_at?: string
          daily_enabled?: boolean
          daily_time?: string
          updated_at?: string
          user_id?: string
          weekly_summary?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'reminder_settings_profile_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      user_plans: {
        Row: {
          created_at: string
          plan_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          plan_id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          plan_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'user_plans_plan_id_fkey'
            columns: ['plan_id']
            isOneToOne: false
            referencedRelation: 'plans'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      record_visit: { Args: { p_visitor: string; p_page: string }; Returns: undefined }
    }
    Enums: {
      appearance: 'ink' | 'night' | 'fuji' | 'forest' | 'sakura' | 'mono'
      plan_mode: 'once' | 'weekly' | 'count' | 'daily' | 'weekdays'
      reminder_kind: 'daily' | 'weekly'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  api: {
    Enums: {},
  },
  public: {
    Enums: {
      appearance: ['ink', 'night', 'fuji', 'forest', 'sakura', 'mono'],
      plan_mode: ['once', 'weekly', 'count', 'daily', 'weekdays'],
      reminder_kind: ['daily', 'weekly'],
    },
  },
} as const
