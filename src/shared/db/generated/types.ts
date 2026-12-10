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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      achievement_definitions: {
        Row: {
          created_at: string
          description_i18n_key: string
          description_template: string
          family_key: string
          id: string
          is_active: boolean
          metric_key: string
          target: number
          tier: string
          tier_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description_i18n_key: string
          description_template: string
          family_key: string
          id: string
          is_active?: boolean
          metric_key: string
          target: number
          tier: string
          tier_order: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description_i18n_key?: string
          description_template?: string
          family_key?: string
          id?: string
          is_active?: boolean
          metric_key?: string
          target?: number
          tier?: string
          tier_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "achievement_definitions_family_key_fkey"
            columns: ["family_key"]
            isOneToOne: false
            referencedRelation: "achievement_families"
            referencedColumns: ["key"]
          },
        ]
      }
      achievement_families: {
        Row: {
          created_at: string
          is_active: boolean
          key: string
          slug: string
          sort_order: number
          title: string
          title_i18n_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active?: boolean
          key: string
          slug: string
          sort_order: number
          title: string
          title_i18n_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          is_active?: boolean
          key?: string
          slug?: string
          sort_order?: number
          title?: string
          title_i18n_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      anatomical_muscles: {
        Row: {
          created_at: string
          is_active: boolean
          key: string
          muscle_group: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active?: boolean
          key: string
          muscle_group: string
          name: string
          sort_order: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          is_active?: boolean
          key?: string
          muscle_group?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      body_measurements: {
        Row: {
          arms: number | null
          body_fat: number | null
          body_weight: number | null
          chest: number | null
          created_at: string
          hips: number | null
          id: string
          legs: number | null
          measured_at: string
          notes: string | null
          updated_at: string
          user_id: string
          waist: number | null
        }
        ComputedFields: never
        Insert: {
          arms?: number | null
          body_fat?: number | null
          body_weight?: number | null
          chest?: number | null
          created_at?: string
          hips?: number | null
          id?: string
          legs?: number | null
          measured_at: string
          notes?: string | null
          updated_at?: string
          user_id: string
          waist?: number | null
        }
        Update: {
          arms?: number | null
          body_fat?: number | null
          body_weight?: number | null
          chest?: number | null
          created_at?: string
          hips?: number | null
          id?: string
          legs?: number | null
          measured_at?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          waist?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "body_measurements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_muscles: {
        Row: {
          activation_score: number
          created_at: string
          exercise_id: string
          muscle_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activation_score: number
          created_at?: string
          exercise_id: string
          muscle_key: string
          updated_at?: string
        }
        Update: {
          activation_score?: number
          created_at?: string
          exercise_id?: string
          muscle_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_muscles_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_muscles_muscle_key_fkey"
            columns: ["muscle_key"]
            isOneToOne: false
            referencedRelation: "anatomical_muscles"
            referencedColumns: ["key"]
          },
        ]
      }
      exercises: {
        Row: {
          catalog_key: string | null
          equipment: string | null
          id: string
          is_active: boolean
          is_custom: boolean | null
          muscle_group: string | null
          name: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          catalog_key?: string | null
          equipment?: string | null
          id?: string
          is_active?: boolean
          is_custom?: boolean | null
          muscle_group?: string | null
          name: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          catalog_key?: string | null
          equipment?: string | null
          id?: string
          is_active?: boolean
          is_custom?: boolean | null
          muscle_group?: string | null
          name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exercises_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_exercises: {
        Row: {
          created_at: string | null
          exercise_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          exercise_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          exercise_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorite_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorite_exercises_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      programs: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_template: boolean | null
          name: string
          user_id: string
          workout_template: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_template?: boolean | null
          name: string
          user_id: string
          workout_template?: NonNullable<Json>
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_template?: boolean | null
          name?: string
          user_id?: string
          workout_template?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "programs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      sets: {
        Row: {
          created_at: string | null
          duration_s: number | null
          exercise_id: string
          id: string
          is_warmup: boolean
          notes: string | null
          reps: number | null
          rpe: number | null
          set_number: number
          weight: number | null
          workout_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          duration_s?: number | null
          exercise_id: string
          id?: string
          is_warmup?: boolean
          notes?: string | null
          reps?: number | null
          rpe?: number | null
          set_number: number
          weight?: number | null
          workout_id: string
        }
        Update: {
          created_at?: string | null
          duration_s?: number | null
          exercise_id?: string
          id?: string
          is_warmup?: boolean
          notes?: string | null
          reps?: number | null
          rpe?: number | null
          set_number?: number
          weight?: number | null
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sets_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sets_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievement_states: {
        Row: {
          achievement_id: string
          seen_at: string | null
          unlocked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_id: string
          seen_at?: string | null
          unlocked_at?: string
          user_id?: string
        }
        Update: {
          achievement_id?: string
          seen_at?: string | null
          unlocked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievement_states_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          auto_rest_timer: boolean
          avatar_url: string | null
          created_at: string | null
          id: string
          name: string | null
        }
        ComputedFields: never
        Insert: {
          auto_rest_timer?: boolean
          avatar_url?: string | null
          created_at?: string | null
          id: string
          name?: string | null
        }
        Update: {
          auto_rest_timer?: boolean
          avatar_url?: string | null
          created_at?: string | null
          id?: string
          name?: string | null
        }
        Relationships: []
      }
      workouts: {
        Row: {
          created_at: string | null
          exercise_order: string[] | null
          finished_at: string | null
          id: string
          name: string | null
          notes: string | null
          program_id: string | null
          started_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          exercise_order?: string[] | null
          finished_at?: string | null
          id?: string
          name?: string | null
          notes?: string | null
          program_id?: string | null
          started_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          exercise_order?: string[] | null
          finished_at?: string | null
          id?: string
          name?: string | null
          notes?: string | null
          program_id?: string | null
          started_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workouts_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_deletion_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      calculate_set_volume: {
        Args: { equipment?: string; reps: number; weight: number }
        Returns: number
      }
      create_custom_exercise: { Args: { payload: Json }; Returns: string }
      delete_workout_cascade: {
        Args: { target_workout_id: string }
        Returns: boolean
      }
      get_achievement_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["CompositeTypes"]["achievement_metrics"]
        SetofOptions: {
          from: "*"
          to: "achievement_metrics"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_achievement_states: {
        Args: { achievement_ids?: string[] }
        Returns: {
          achievement_id: string
          seen_at: string
          unlocked_at: string
        }[]
      }
      get_achievements: {
        Args: { client_timezone?: string }
        Returns: {
          current: number
          description: string
          family_key: string
          id: string
          progress: number
          seen_at: string
          slug: string
          target: number
          tier: string
          title: string
          unlocked: boolean
          unlocked_at: string
        }[]
      }
      get_dashboard_data: {
        Args: { client_timezone?: string }
        Returns: Database["public"]["CompositeTypes"]["dashboard_data"]
        SetofOptions: {
          from: "*"
          to: "dashboard_data"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_exercise_personal_records: {
        Args: { client_timezone?: string; target_exercise_id: string }
        Returns: {
          achieved_date: string
          duration_s: number
          record_type: string
          reps: number
          value: number
          weight: number
          workout_id: string
        }[]
      }
      get_latest_exercise_sets: {
        Args: Record<PropertyKey, never>
        Returns: {
          duration_s: number
          exercise_id: string
          reps: number
          rpe: number
          set_number: number
          weight: number
        }[]
      }
      get_popular_exercises: {
        Args: { lim?: number }
        Returns: {
          exercise_id: string
          usage_count: number
        }[]
      }
      get_progress_exercise_progress: {
        Args: {
          client_timezone?: string
          period_since?: string
          target_exercise_id?: string
        }
        Returns: Database["public"]["CompositeTypes"]["progress_exercise_progress_entry"][]
      }
      get_progress_global_stats: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["CompositeTypes"]["progress_global_stats"]
        SetofOptions: {
          from: "*"
          to: "progress_global_stats"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_progress_period_summary: {
        Args: { period_since?: string }
        Returns: Database["public"]["CompositeTypes"]["progress_period_summary"]
        SetofOptions: {
          from: "*"
          to: "progress_period_summary"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_workout_personal_records: {
        Args: { target_workout_id: string }
        Returns: {
          exercise_id: string
          previous_value: number
          record_type: string
          set_id: string
          value: number
        }[]
      }
      mark_achievement_states_seen: {
        Args: { achievement_ids: string[] }
        Returns: string
      }
      save_workout_with_sets: {
        Args: { payload: Json }
        Returns: {
          saved_at: string
          sets_count: number
          workout_id: string
        }[]
      }
      sync_unlocked_achievement_states: {
        Args: { achievement_ids: string[] }
        Returns: undefined
      }
      update_program_template_if_unchanged: {
        Args: {
          original_template: Json
          target_program_id: string
          updated_template: Json
        }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      achievement_metrics: {
        total_workouts: number | null
        total_sets: number | null
        total_reps: number | null
        total_volume: number | null
        unique_exercises: number | null
        distinct_muscle_groups: number | null
        best_1rm: number | null
        total_duration_hours: number | null
        workout_dates: string[] | null
      }
      dashboard_calendar_workout: {
        id: string | null
        name: string | null
        started_at: string | null
        sets_count: number | null
      }
      dashboard_data: {
        profile:
          | Database["public"]["CompositeTypes"]["dashboard_profile"]
          | null
        recent_workouts:
          | Database["public"]["CompositeTypes"]["dashboard_recent_workout"][]
          | null
        week_stats:
          | Database["public"]["CompositeTypes"]["dashboard_week_stats"]
          | null
        prev_week_stats:
          | Database["public"]["CompositeTypes"]["dashboard_week_stats"]
          | null
        calendar_workouts:
          | Database["public"]["CompositeTypes"]["dashboard_calendar_workout"][]
          | null
        streak: number | null
      }
      dashboard_profile: {
        avatar_url: string | null
        display_name: string | null
      }
      dashboard_recent_workout: {
        id: string | null
        name: string | null
        started_at: string | null
        sets_count: number | null
        volume: number | null
        muscle_groups: string[] | null
        duration: number | null
      }
      dashboard_week_stats: {
        workouts: number | null
        sets: number | null
        volume: number | null
      }
      progress_exercise_progress_entry: {
        exercise_id: string | null
        exercise_name: string | null
        data:
          | Database["public"]["CompositeTypes"]["progress_exercise_progress_point"][]
          | null
      }
      progress_exercise_progress_point: {
        date: string | null
        best_weight: number | null
        total_volume: number | null
        estimated_1rm: number | null
      }
      progress_global_stats: {
        streak: number | null
        last_comparison:
          | Database["public"]["CompositeTypes"]["progress_last_workout_comparison"]
          | null
      }
      progress_last_workout_comparison: {
        last_date: string | null
        last_volume: number | null
        last_sets: number | null
        last_duration: number | null
        prev_volume: number | null
        prev_sets: number | null
        volume_diff: number | null
        sets_diff: number | null
      }
      progress_muscle_tonnage: {
        muscle_group: string | null
        label: string | null
        volume: number | null
      }
      progress_period_stats: {
        total_workouts: number | null
        avg_duration: number | null
      }
      progress_period_summary: {
        stats:
          | Database["public"]["CompositeTypes"]["progress_period_stats"]
          | null
        muscle_tonnage:
          | Database["public"]["CompositeTypes"]["progress_muscle_tonnage"][]
          | null
        top_exercises:
          | Database["public"]["CompositeTypes"]["progress_top_exercise"][]
          | null
      }
      progress_top_exercise: {
        exercise_id: string | null
        exercise_name: string | null
        volume: number | null
        sets: number | null
      }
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
    Enums: {},
  },
} as const
