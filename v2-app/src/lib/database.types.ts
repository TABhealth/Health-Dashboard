export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      activity_marks: {
        Row: {
          executions: number
          local_date: string
          tracker_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          executions?: number
          local_date: string
          tracker_id: string
          user_id: string
        }
        Update: {
          executions?: number
          local_date?: string
          tracker_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'activity_marks_user_id_tracker_id_fkey'
            columns: ['user_id', 'tracker_id']
            isOneToOne: false
            referencedRelation: 'activity_trackers'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      activity_trackers: {
        Row: {
          archived: boolean
          id: string
          multiple: boolean
          name: string
          revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          id: string
          multiple?: boolean
          name: string
          revision?: number
          user_id: string
        }
        Update: {
          archived?: boolean
          id?: string
          multiple?: boolean
          name?: string
          revision?: number
          user_id?: string
        }
        Relationships: []
      }
      apple_health_goals: {
        Row: {
          daily_steps: number | null
          exercise_minutes: number | null
          move_kcal: number | null
          revision: number
          sleep_minutes: number | null
          stand_hours: number | null
          user_id: string
          weekly_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          daily_steps?: number | null
          exercise_minutes?: number | null
          move_kcal?: number | null
          revision?: number
          sleep_minutes?: number | null
          stand_hours?: number | null
          user_id?: string
          weekly_minutes?: number | null
        }
        Update: {
          daily_steps?: number | null
          exercise_minutes?: number | null
          move_kcal?: number | null
          revision?: number
          sleep_minutes?: number | null
          stand_hours?: number | null
          user_id?: string
          weekly_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'apple_health_goals_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'user_settings'
            referencedColumns: ['user_id']
          },
        ]
      }
      apple_ring_history: {
        Row: {
          changed_at: string
          exercise_minutes: number | null
          move_kcal: number | null
          revision: number
          stand_hours: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          exercise_minutes?: number | null
          move_kcal?: number | null
          revision: number
          stand_hours?: number | null
          user_id: string
        }
        Update: {
          changed_at?: string
          exercise_minutes?: number | null
          move_kcal?: number | null
          revision?: number
          stand_hours?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'apple_ring_history_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'apple_health_goals'
            referencedColumns: ['user_id']
          },
        ]
      }
      body_measurement_values: {
        Row: {
          metric_code: string
          unit: string
          user_id: string
          value: number
          value_kind: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          metric_code: string
          unit: string
          user_id: string
          value: number
          value_kind: string
          version_id: string
        }
        Update: {
          metric_code?: string
          unit?: string
          user_id?: string
          value?: number
          value_kind?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'body_measurement_values_metric_code_unit_fkey'
            columns: ['metric_code', 'unit']
            isOneToOne: false
            referencedRelation: 'body_metric_definitions'
            referencedColumns: ['code', 'unit']
          },
          {
            foreignKeyName: 'body_measurement_values_user_id_version_id_fkey'
            columns: ['user_id', 'version_id']
            isOneToOne: false
            referencedRelation: 'body_measurement_versions'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      body_measurement_versions: {
        Row: {
          client_request_id: string
          created_at: string
          device: string | null
          external_id: string | null
          id: string
          imported_at: string | null
          is_deleted: boolean
          local_date: string
          measured_at: string
          measurement_id: string
          notes: string | null
          revision: number
          source: string
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_request_id: string
          created_at?: string
          device?: string | null
          external_id?: string | null
          id?: string
          imported_at?: string | null
          is_deleted?: boolean
          local_date: string
          measured_at: string
          measurement_id: string
          notes?: string | null
          revision: number
          source: string
          timezone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          client_request_id?: string
          created_at?: string
          device?: string | null
          external_id?: string | null
          id?: string
          imported_at?: string | null
          is_deleted?: boolean
          local_date?: string
          measured_at?: string
          measurement_id?: string
          notes?: string | null
          revision?: number
          source?: string
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      body_metric_definitions: {
        Row: {
          code: string
          maximum: number
          minimum: number
          minimum_inclusive: boolean
          unit: string
        }
        ComputedFields: never
        Insert: {
          code: string
          maximum: number
          minimum: number
          minimum_inclusive?: boolean
          unit: string
        }
        Update: {
          code?: string
          maximum?: number
          minimum?: number
          minimum_inclusive?: boolean
          unit?: string
        }
        Relationships: []
      }
      body_setting_versions: {
        Row: {
          baseline_weight_kg: number | null
          client_request_id: string
          created_at: string
          height_cm: number | null
          height_valid_from: string
          id: string
          revision: number
          start_date: string | null
          target_date: string | null
          target_weight_kg: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          baseline_weight_kg?: number | null
          client_request_id: string
          created_at?: string
          height_cm?: number | null
          height_valid_from: string
          id?: string
          revision: number
          start_date?: string | null
          target_date?: string | null
          target_weight_kg?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          baseline_weight_kg?: number | null
          client_request_id?: string
          created_at?: string
          height_cm?: number | null
          height_valid_from?: string
          id?: string
          revision?: number
          start_date?: string | null
          target_date?: string | null
          target_weight_kg?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'body_setting_versions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'user_settings'
            referencedColumns: ['user_id']
          },
        ]
      }
      body_tape_entries: {
        Row: {
          cm: number
          id: string
          local_date: string
          point_id: string | null
          preset: string | null
          revision: number
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cm: number
          id: string
          local_date: string
          point_id?: string | null
          preset?: string | null
          revision?: number
          timezone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cm?: number
          id?: string
          local_date?: string
          point_id?: string | null
          preset?: string | null
          revision?: number
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'body_tape_entries_point_id_user_id_fkey'
            columns: ['point_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'body_tape_points'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      body_tape_points: {
        Row: {
          id: string
          label: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          user_id?: string
        }
        Update: {
          id?: string
          label?: string
          user_id?: string
        }
        Relationships: []
      }
      body_tape_routines: {
        Row: {
          routine_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          routine_id: string
          user_id?: string
        }
        Update: {
          routine_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'body_tape_routines_routine_id_user_id_fkey'
            columns: ['routine_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_definitions'
            referencedColumns: ['id', 'user_id']
          },
        ]
      }
      dashboard_layouts: {
        Row: {
          hidden: string[]
          metrics: string[]
          revision: number
          sections: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          hidden: string[]
          metrics: string[]
          revision: number
          sections: string[]
          updated_at?: string
          user_id?: string
        }
        Update: {
          hidden?: string[]
          metrics?: string[]
          revision?: number
          sections?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      goal_changes: {
        Row: {
          area: string
          changed_at: string
          current_values: NonNullable<Json>
          previous: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area: string
          changed_at?: string
          current_values: NonNullable<Json>
          previous?: Json | null
          user_id: string
        }
        Update: {
          area?: string
          changed_at?: string
          current_values?: NonNullable<Json>
          previous?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      measurement_adjustments: {
        Row: {
          created_at: string
          domain: string
          item: string
          local_date: string
          original: string
          replacement: string | null
          revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain: string
          item: string
          local_date: string
          original: string
          replacement?: string | null
          revision: number
          user_id?: string
        }
        Update: {
          created_at?: string
          domain?: string
          item?: string
          local_date?: string
          original?: string
          replacement?: string | null
          revision?: number
          user_id?: string
        }
        Relationships: []
      }
      mobility_exercises: {
        Row: {
          category: string
          created_at: string
          id: string
          instruction: string
          name: string
          region: string
          revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id: string
          instruction: string
          name: string
          region: string
          revision: number
          user_id?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          instruction?: string
          name?: string
          region?: string
          revision?: number
          user_id?: string
        }
        Relationships: []
      }
      mobility_programs: {
        Row: {
          created_at: string
          id: string
          name: string
          revision: number
          starts_on: string
          steps: NonNullable<Json>
          timezone: string
          user_id: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          name: string
          revision: number
          starts_on?: string
          steps: NonNullable<Json>
          timezone?: string
          user_id?: string
          weekdays: number[]
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          revision?: number
          starts_on?: string
          steps?: NonNullable<Json>
          timezone?: string
          user_id?: string
          weekdays?: number[]
        }
        Relationships: []
      }
      mobility_sessions: {
        Row: {
          created_at: string
          deleted: boolean
          id: string
          local_date: string
          program_id: string
          program_revision: number
          revision: number
          seconds: number
          skipped: number[]
          timezone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted?: boolean
          id: string
          local_date: string
          program_id: string
          program_revision: number
          revision: number
          seconds: number
          skipped?: number[]
          timezone?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          deleted?: boolean
          id?: string
          local_date?: string
          program_id?: string
          program_revision?: number
          revision?: number
          seconds?: number
          skipped?: number[]
          timezone?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'mobility_sessions_user_id_program_id_program_revision_fkey'
            columns: ['user_id', 'program_id', 'program_revision']
            isOneToOne: false
            referencedRelation: 'mobility_programs'
            referencedColumns: ['user_id', 'id', 'revision']
          },
        ]
      }
      nutrition_goals: {
        Row: {
          carbs: number | null
          fat: number | null
          fibre: number | null
          kcal: number | null
          ml: number | null
          protein: number | null
          sugar: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          carbs?: number | null
          fat?: number | null
          fibre?: number | null
          kcal?: number | null
          ml?: number | null
          protein?: number | null
          sugar?: number | null
          user_id?: string
        }
        Update: {
          carbs?: number | null
          fat?: number | null
          fibre?: number | null
          kcal?: number | null
          ml?: number | null
          protein?: number | null
          sugar?: number | null
          user_id?: string
        }
        Relationships: []
      }
      nutrition_records: {
        Row: {
          category: string
          created_at: string
          favorite: boolean
          id: string
          items: NonNullable<Json>
          kind: string
          local_date: string
          revision: string
          timezone: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          favorite?: boolean
          id: string
          items: NonNullable<Json>
          kind: string
          local_date: string
          revision?: string
          timezone: string
          title: string
          user_id?: string
        }
        Update: {
          category?: string
          created_at?: string
          favorite?: boolean
          id?: string
          items?: NonNullable<Json>
          kind?: string
          local_date?: string
          revision?: string
          timezone?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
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
      routine_category_changes: {
        Row: {
          category: string
          created_at: string
          effective_day: string
          revision: number
          routine_id: string
          through_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          effective_day: string
          revision: number
          routine_id: string
          through_version: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          effective_day?: string
          revision?: number
          routine_id?: string
          through_version?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'routine_category_changes_routine_id_user_id_fkey'
            columns: ['routine_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'routine_definitions'
            referencedColumns: ['id', 'user_id']
          },
        ]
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
          executions: number | null
          expected_revision: number
          id: string
          instance_id: string | null
          moved_to_date: string | null
          occurred_at: string
          requested_status: string | null
          revision: number
          status: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_request_id: string
          created_at?: string
          executions?: number | null
          expected_revision: number
          id?: string
          instance_id?: string | null
          moved_to_date?: string | null
          occurred_at?: string
          requested_status?: string | null
          revision: number
          status: string
          task_id?: string | null
          user_id: string
        }
        Update: {
          client_request_id?: string
          created_at?: string
          executions?: number | null
          expected_revision?: number
          id?: string
          instance_id?: string | null
          moved_to_date?: string | null
          occurred_at?: string
          requested_status?: string | null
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
          daily_target: number
          day_period: string | null
          description: string | null
          duration_minutes: number | null
          effective_from: string
          end_date: string | null
          id: string
          interval_count: number | null
          local_time: string | null
          module_path: string | null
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
          daily_target?: number
          day_period?: string | null
          description?: string | null
          duration_minutes?: number | null
          effective_from: string
          end_date?: string | null
          id?: string
          interval_count?: number | null
          local_time?: string | null
          module_path?: string | null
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
          daily_target?: number
          day_period?: string | null
          description?: string | null
          duration_minutes?: number | null
          effective_from?: string
          end_date?: string | null
          id?: string
          interval_count?: number | null
          local_time?: string | null
          module_path?: string | null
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
      strength_exercises: {
        Row: {
          device: string
          modality: string
          name: string
          primary_muscle: string | null
          secondary_muscle: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device?: string
          modality: string
          name: string
          primary_muscle?: string | null
          secondary_muscle?: string | null
          user_id?: string
        }
        Update: {
          device?: string
          modality?: string
          name?: string
          primary_muscle?: string | null
          secondary_muscle?: string | null
          user_id?: string
        }
        Relationships: []
      }
      strength_goals: {
        Row: {
          user_id: string
          weekly: number | null
          yearly: number | null
        }
        ComputedFields: never
        Insert: {
          user_id?: string
          weekly?: number | null
          yearly?: number | null
        }
        Update: {
          user_id?: string
          weekly?: number | null
          yearly?: number | null
        }
        Relationships: []
      }
      strength_routine_links: {
        Row: {
          completion_revision: number | null
          instance_id: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completion_revision?: number | null
          instance_id: string
          session_id: string
          user_id?: string
        }
        Update: {
          completion_revision?: number | null
          instance_id?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'strength_routine_links_instance_id_fkey'
            columns: ['instance_id']
            isOneToOne: true
            referencedRelation: 'routine_instances'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'strength_routine_links_user_id_session_id_fkey'
            columns: ['user_id', 'session_id']
            isOneToOne: false
            referencedRelation: 'strength_sessions'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      strength_sessions: {
        Row: {
          calories_kcal: number | null
          elapsed_seconds: number
          id: string
          rest_seconds: number
          rest_until: string | null
          revision: number
          running_since: string | null
          started_at: string
          state: string
          template_name: string | null
          timezone: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calories_kcal?: number | null
          elapsed_seconds?: number
          id?: string
          rest_seconds?: number
          rest_until?: string | null
          revision?: number
          running_since?: string | null
          started_at?: string
          state?: string
          template_name?: string | null
          timezone: string
          title: string
          user_id?: string
        }
        Update: {
          calories_kcal?: number | null
          elapsed_seconds?: number
          id?: string
          rest_seconds?: number
          rest_until?: string | null
          revision?: number
          running_since?: string | null
          started_at?: string
          state?: string
          template_name?: string | null
          timezone?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      strength_sets: {
        Row: {
          done: boolean
          exercise: string
          id: string
          kg: number | null
          kind: string
          notes: string | null
          position: number
          reps: number | null
          request_id: string
          rir: number | null
          rpe: number | null
          seconds: number | null
          session_id: string
          side: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          done?: boolean
          exercise: string
          id?: string
          kg?: number | null
          kind?: string
          notes?: string | null
          position: number
          reps?: number | null
          request_id?: string
          rir?: number | null
          rpe?: number | null
          seconds?: number | null
          session_id: string
          side?: string | null
          user_id?: string
        }
        Update: {
          done?: boolean
          exercise?: string
          id?: string
          kg?: number | null
          kind?: string
          notes?: string | null
          position?: number
          reps?: number | null
          request_id?: string
          rir?: number | null
          rpe?: number | null
          seconds?: number | null
          session_id?: string
          side?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'strength_sets_user_id_session_id_fkey'
            columns: ['user_id', 'session_id']
            isOneToOne: false
            referencedRelation: 'strength_sessions'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      strength_template_sets: {
        Row: {
          exercise: string
          kg: number | null
          kind: string
          ordinal: number
          position: number
          reps: number | null
          seconds: number | null
          side: string | null
          template_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          exercise: string
          kg?: number | null
          kind: string
          ordinal: number
          position: number
          reps?: number | null
          seconds?: number | null
          side?: string | null
          template_id: string
          user_id: string
        }
        Update: {
          exercise?: string
          kg?: number | null
          kind?: string
          ordinal?: number
          position?: number
          reps?: number | null
          seconds?: number | null
          side?: string | null
          template_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'strength_template_sets_user_id_template_id_fkey'
            columns: ['user_id', 'template_id']
            isOneToOne: false
            referencedRelation: 'strength_templates'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      strength_templates: {
        Row: {
          created_at: string
          id: string
          name: string
          source_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          source_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          source_id?: string
          user_id?: string
        }
        Relationships: []
      }
      supplement_intakes: {
        Row: {
          created_at: string
          local_date: string
          revision: number
          status: string
          supplement_id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          local_date: string
          revision: number
          status: string
          supplement_id: string
          user_id?: string
          version: number
        }
        Update: {
          created_at?: string
          local_date?: string
          revision?: number
          status?: string
          supplement_id?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: 'supplement_intakes_user_id_supplement_id_version_fkey'
            columns: ['user_id', 'supplement_id', 'version']
            isOneToOne: false
            referencedRelation: 'supplement_versions'
            referencedColumns: ['user_id', 'supplement_id', 'revision']
          },
        ]
      }
      supplement_versions: {
        Row: {
          active: boolean
          amount: number
          created_at: string
          form: string
          ingredients: NonNullable<Json>
          name: string
          revision: number
          starts_on: string
          supplement_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount: number
          created_at?: string
          form: string
          ingredients: NonNullable<Json>
          name: string
          revision: number
          starts_on: string
          supplement_id?: string
          user_id?: string
        }
        Update: {
          active?: boolean
          amount?: number
          created_at?: string
          form?: string
          ingredients?: NonNullable<Json>
          name?: string
          revision?: number
          starts_on?: string
          supplement_id?: string
          user_id?: string
        }
        Relationships: []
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
      apple_health_report: { Args: { p_from: string; p_to: string }; Returns: Json }
      create_counted_routine: {
        Args: {
          p_category: string
          p_daily_target: number
          p_day_period?: string
          p_description?: string
          p_duration_minutes?: number
          p_effective_from: string
          p_end_date?: string
          p_interval_count?: number
          p_local_time?: string
          p_module_path: string
          p_month_day?: number
          p_priority?: number
          p_recurrence_kind: string
          p_title: string
          p_weekdays?: number[]
          p_weekly_target?: number
        }
        Returns: string
      }
      create_linked_routine: {
        Args: {
          p_category: string
          p_day_period?: string
          p_description?: string
          p_duration_minutes?: number
          p_effective_from: string
          p_end_date?: string
          p_interval_count?: number
          p_local_time?: string
          p_module_path: string
          p_month_day?: number
          p_priority?: number
          p_recurrence_kind: string
          p_title: string
          p_weekdays?: number[]
          p_weekly_target?: number
        }
        Returns: string
      }
      edit_tracker: {
        Args: {
          p_action: string
          p_day?: string
          p_id: string
          p_name?: string
          p_owner: string
          p_revision: number
        }
        Returns: undefined
      }
      hae_commit: { Args: { p_digest: string; p_rows: Json }; Returns: undefined }
      hae_format_batch: {
        Args: { p_digest: string; p_issues: string[]; p_omitted: string[]; p_rows: Json }
        Returns: number
      }
      hae_issue: {
        Args: {
          p_digest: string
          p_kind: string
          p_replace?: string
          p_scopes: string[]
          p_source: string
          p_version: number
          p_zone: string
        }
        Returns: string
      }
      hae_lookup: { Args: { p_digest: string }; Returns: Json }
      hae_rejection: {
        Args: { p_digest: string; p_reason?: string; p_status: number }
        Returns: undefined
      }
      hae_review: { Args: { p_accept: boolean; p_id: string }; Returns: undefined }
      hae_revoke: { Args: { p_id: string }; Returns: undefined }
      hae_status: { Args: Record<PropertyKey, never>; Returns: Json }
      health_os_mfa_ok: { Args: Record<PropertyKey, never>; Returns: boolean }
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
          executions: number | null
          expected_revision: number
          id: string
          instance_id: string | null
          moved_to_date: string | null
          occurred_at: string
          requested_status: string | null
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
      health_os_v2_create_tape_routine: { Args: { p_month_day: number }; Returns: string }
      health_os_v2_demo_oauth: {
        Args: {
          p_data: Json
          p_op: string
          p_registration: string
          p_session: string
          p_user: string
        }
        Returns: Json
      }
      health_os_v2_import_claim: { Args: { p_job_id: string; p_lease: string }; Returns: Json }
      health_os_v2_import_connect_mock: {
        Args: { p_provider_user_id: string; p_user_id: string }
        Returns: string
      }
      health_os_v2_import_disconnect: { Args: { p_connection_id: string }; Returns: undefined }
      health_os_v2_import_page: {
        Args: {
          p_job_id: string
          p_lease: string
          p_next_offset: number
          p_offset: number
          p_records: Json
          p_revision: number
          p_watermark: number
        }
        Returns: undefined
      }
      health_os_v2_import_retry: {
        Args: { p_delay: number; p_error: string; p_job_id: string; p_lease: string }
        Returns: undefined
      }
      health_os_v2_import_start: {
        Args: { p_connection_id: string; p_request_id: string }
        Returns: string
      }
      health_os_v2_import_status: { Args: Record<PropertyKey, never>; Returns: Json }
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
      health_os_v2_oauth: {
        Args: { p_data?: Json; p_op: string; p_session: string; p_user: string }
        Returns: Json
      }
      health_os_v2_plan_snapshot: { Args: { p_end: string; p_start: string }; Returns: Json }
      health_os_v2_record_weekly_completion: {
        Args: { p_date: string; p_request_id: string; p_routine_id: string }
        Returns: {
          client_request_id: string
          created_at: string
          executions: number | null
          expected_revision: number
          id: string
          instance_id: string | null
          moved_to_date: string | null
          occurred_at: string
          requested_status: string | null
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
      health_os_v2_save_body_measurement: {
        Args: {
          p_client_request_id: string
          p_delete?: boolean
          p_expected_revision: number
          p_measured_at: string
          p_measurement_id: string
          p_notes: string
          p_timezone: string
          p_values: Json
        }
        Returns: string
      }
      health_os_v2_save_body_settings: {
        Args: {
          p_baseline_weight_kg: number
          p_client_request_id: string
          p_expected_revision: number
          p_height_cm: number
          p_height_valid_from: string
          p_start_date: string
          p_target_date: string
          p_target_weight_kg: number
        }
        Returns: string
      }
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
      health_os_v2_save_tape_entry: {
        Args: {
          p_cm: number
          p_date: string
          p_id: string
          p_point: string
          p_preset: string
          p_revision: number
          p_timezone: string
        }
        Returns: undefined
      }
      health_os_v2_valid_food_items: { Args: { items: Json }; Returns: boolean }
      health_os_v2_valid_food_values: { Args: { items: Json }; Returns: boolean }
      manage_routine: {
        Args: {
          p_action: string
          p_category?: string
          p_id: string
          p_latest: string
          p_revision: number
          p_updated: string
        }
        Returns: undefined
      }
      mobility_snapshot: { Args: { p_end?: string; p_start?: string }; Returns: Json }
      save_apple_goals: {
        Args: { p_minutes: number; p_revision: number; p_sleep: number; p_steps: number }
        Returns: undefined
      }
      save_apple_targets: {
        Args: {
          p_exercise: number
          p_minutes: number
          p_move: number
          p_revision: number
          p_sleep: number
          p_stand: number
          p_steps: number
        }
        Returns: undefined
      }
      strength_check_set: {
        Args: { p_done: boolean; p_revision: number; p_session: string; p_set: string }
        Returns: undefined
      }
      strength_correct_completed: {
        Args: {
          p_day: string
          p_delete: boolean
          p_kcal?: number
          p_revision: number
          p_seconds: number
          p_session: string
        }
        Returns: undefined
      }
      strength_remove_template: { Args: { p_id: string }; Returns: undefined }
      strength_reorder: {
        Args: { p_after: string[]; p_before: string[]; p_session: string }
        Returns: undefined
      }
      strength_save_plan: {
        Args: { p_name: string; p_previous?: string; p_sets: Json }
        Returns: string
      }
      strength_start_template: { Args: { p_source: string; p_zone: string }; Returns: string }
      supplement_snapshot: { Args: { p_end?: string; p_start?: string }; Returns: Json }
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
