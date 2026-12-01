export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          created_at: string
          id: string
          locale: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          locale?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          locale?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      routine_definitions: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          is_active: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      routine_exception_revisions: {
        Row: {
          active: boolean
          created_at: string
          ends_on: string
          exception_id: string
          id: string
          kind: string
          revision: number
          starts_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active: boolean
          created_at?: string
          ends_on: string
          exception_id: string
          id?: string
          kind: string
          revision: number
          starts_on: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          ends_on?: string
          exception_id?: string
          id?: string
          kind?: string
          revision?: number
          starts_on?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'routine_exception_revisions_exception_id_fkey'
            columns: ['exception_id']
            isOneToOne: false
            referencedRelation: 'routine_current_exceptions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'routine_exception_revisions_exception_id_fkey'
            columns: ['exception_id']
            isOneToOne: false
            referencedRelation: 'routine_exceptions'
            referencedColumns: ['id']
          },
        ]
      }
      routine_exceptions: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          kind: string
          note: string | null
          routine_id: string
          starts_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          kind: string
          note?: string | null
          routine_id: string
          starts_on: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          kind?: string
          note?: string | null
          routine_id?: string
          starts_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'routine_exceptions_routine_id_user_id_fkey'
            columns: ['routine_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_definitions'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      routine_instances: {
        Row: {
          created_at: string
          id: string
          local_date: string
          routine_id: string
          timezone: string
          user_id: string
          version_id: string
          week_starts_on: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          local_date: string
          routine_id: string
          timezone: string
          user_id: string
          version_id: string
          week_starts_on: number
        }
        Update: {
          created_at?: string
          id?: string
          local_date?: string
          routine_id?: string
          timezone?: string
          user_id?: string
          version_id?: string
          week_starts_on?: number
        }
        Relationships: [
          {
            foreignKeyName: 'routine_instances_version_owner_fkey'
            columns: ['version_id', 'routine_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_versions'
            referencedColumns: ['id', 'routine_id', 'user_id']
          },
        ]
      }
      routine_status_events: {
        Row: {
          client_request_id: string
          created_at: string
          expected_revision: number
          id: string
          instance_id: string | null
          moved_to_date: string | null
          occurred_at: string
          revision: number
          status: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_request_id: string
          created_at?: string
          expected_revision: number
          id?: string
          instance_id?: string | null
          moved_to_date?: string | null
          occurred_at?: string
          revision: number
          status: string
          task_id?: string | null
          user_id: string
        }
        Update: {
          client_request_id?: string
          created_at?: string
          expected_revision?: number
          id?: string
          instance_id?: string | null
          moved_to_date?: string | null
          occurred_at?: string
          revision?: number
          status?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'routine_status_events_instance_owner_fkey'
            columns: ['instance_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_instances'
            referencedColumns: ['id', 'user_id']
          },
          {
            foreignKeyName: 'routine_status_events_task_owner_fkey'
            columns: ['task_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_tasks'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      routine_tasks: {
        Row: {
          created_at: string
          description: string | null
          id: string
          local_date: string
          timezone: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          local_date: string
          timezone: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          local_date?: string
          timezone?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      routine_versions: {
        Row: {
          category: string
          created_at: string
          day_period: string | null
          description: string | null
          duration_minutes: number | null
          effective_from: string
          end_date: string | null
          id: string
          interval_count: number | null
          local_time: string | null
          month_day: number | null
          priority: number
          recurrence_kind: string
          routine_id: string
          title: string
          user_id: string
          weekdays: number[] | null
          weekly_target: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          day_period?: string | null
          description?: string | null
          duration_minutes?: number | null
          effective_from: string
          end_date?: string | null
          id?: string
          interval_count?: number | null
          local_time?: string | null
          month_day?: number | null
          priority?: number
          recurrence_kind: string
          routine_id: string
          title: string
          user_id: string
          weekdays?: number[] | null
          weekly_target?: number | null
        }
        Update: {
          category?: string
          created_at?: string
          day_period?: string | null
          description?: string | null
          duration_minutes?: number | null
          effective_from?: string
          end_date?: string | null
          id?: string
          interval_count?: number | null
          local_time?: string | null
          month_day?: number | null
          priority?: number
          recurrence_kind?: string
          routine_id?: string
          title?: string
          user_id?: string
          weekdays?: number[] | null
          weekly_target?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'routine_versions_routine_id_user_id_fkey'
            columns: ['routine_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_definitions'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      user_settings: {
        Row: {
          created_at: string
          distance_unit: string
          energy_unit: string
          updated_at: string
          user_id: string
          volume_unit: string
          week_starts_on: number
          weight_unit: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distance_unit?: string
          energy_unit?: string
          updated_at?: string
          user_id: string
          volume_unit?: string
          week_starts_on?: number
          weight_unit?: string
        }
        Update: {
          created_at?: string
          distance_unit?: string
          energy_unit?: string
          updated_at?: string
          user_id?: string
          volume_unit?: string
          week_starts_on?: number
          weight_unit?: string
        }
        Relationships: []
      }
    }
    Views: {
      routine_current_exceptions: {
        Row: {
          ends_on: string | null
          id: string
          kind: string | null
          revision: number | null
          routine_id: string
          starts_on: string | null
          user_id: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'routine_exceptions_routine_id_user_id_fkey'
            columns: ['routine_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_definitions'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
    }
    Functions: {
      health_os_v2_change_routine_status: {
        Args: {
          p_client_request_id: string
          p_expected_revision: number
          p_instance_id: string
          p_moved_to_date: string
          p_status: string
          p_task_id: string
        }
        Returns: {
          client_request_id: string
          created_at: string
          expected_revision: number
          id: string
          instance_id: string | null
          moved_to_date: string | null
          occurred_at: string
          revision: number
          status: string
          task_id: string | null
          user_id: string
        }
        SetofOptions: {
          from: '*'
          to: 'routine_status_events'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      health_os_v2_create_routine: {
        Args: {
          p_category: string
          p_day_period?: string
          p_description?: string
          p_duration_minutes?: number
          p_effective_from: string
          p_end_date?: string
          p_interval_count?: number
          p_local_time?: string
          p_month_day?: number
          p_priority?: number
          p_recurrence_kind: string
          p_title: string
          p_weekdays?: number[]
          p_weekly_target?: number
        }
        Returns: string
      }
      health_os_v2_create_routine_pauses: {
        Args: { p_end: string; p_kind: string; p_routine_ids: string[]; p_start: string }
        Returns: number
      }
      health_os_v2_is_valid_timezone: { Args: { candidate: string }; Returns: boolean }
      health_os_v2_materialize_routine: {
        Args: {
          p_local_date: string
          p_routine_id: string
          p_timezone: string
          p_version_id: string
          p_week_starts_on: number
        }
        Returns: {
          created_at: string
          id: string
          local_date: string
          routine_id: string
          timezone: string
          user_id: string
          version_id: string
          week_starts_on: number
        }
        SetofOptions: {
          from: '*'
          to: 'routine_instances'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      health_os_v2_plan_snapshot: { Args: { p_end: string; p_start: string }; Returns: Json }
      health_os_v2_record_weekly_completion: {
        Args: { p_date: string; p_request_id: string; p_routine_id: string }
        Returns: {
          client_request_id: string
          created_at: string
          expected_revision: number
          id: string
          instance_id: string | null
          moved_to_date: string | null
          occurred_at: string
          revision: number
          status: string
          task_id: string | null
          user_id: string
        }
        SetofOptions: {
          from: '*'
          to: 'routine_status_events'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      health_os_v2_revise_routine_exception: {
        Args: {
          p_active: boolean
          p_ends_on: string
          p_exception_id: string
          p_expected_revision: number
          p_kind: string
          p_starts_on: string
        }
        Returns: {
          active: boolean
          created_at: string
          ends_on: string
          exception_id: string
          id: string
          kind: string
          revision: number
          starts_on: string
          user_id: string
        }
        SetofOptions: {
          from: '*'
          to: 'routine_exception_revisions'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      health_os_v2_routine_caller_id: { Args: Record<PropertyKey, never>; Returns: string }
      health_os_v2_save_settings: {
        Args: {
          p_distance_unit: string
          p_energy_unit: string
          p_locale: string
          p_timezone: string
          p_volume_unit: string
          p_week_starts_on: number
          p_weight_unit: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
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
  public: {
    Enums: {},
  },
} as const
