export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          after: Json | null;
          at: string;
          before: Json | null;
          id: string;
          row_id: string | null;
          table_name: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          id?: string;
          row_id?: string | null;
          table_name: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          id?: string;
          row_id?: string | null;
          table_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          emergency_name: string | null;
          emergency_phone: string | null;
          full_name: string;
          id: string;
          joined_at: string | null;
          leaderboard_opt_out: boolean;
          locale: string;
          pdpa_consent_at: string | null;
          permission_level: Database["public"]["Enums"]["permission_level"];
          phone: string | null;
          photo_path: string | null;
          programme: string | null;
          show_phone: boolean;
          silat_level_id: string | null;
          status: Database["public"]["Enums"]["member_status"];
          student_id: string | null;
          updated_at: string;
          year_of_study: number | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          emergency_name?: string | null;
          emergency_phone?: string | null;
          full_name?: string;
          id: string;
          joined_at?: string | null;
          leaderboard_opt_out?: boolean;
          locale?: string;
          pdpa_consent_at?: string | null;
          permission_level?: Database["public"]["Enums"]["permission_level"];
          phone?: string | null;
          photo_path?: string | null;
          programme?: string | null;
          show_phone?: boolean;
          silat_level_id?: string | null;
          status?: Database["public"]["Enums"]["member_status"];
          student_id?: string | null;
          updated_at?: string;
          year_of_study?: number | null;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          emergency_name?: string | null;
          emergency_phone?: string | null;
          full_name?: string;
          id?: string;
          joined_at?: string | null;
          leaderboard_opt_out?: boolean;
          locale?: string;
          pdpa_consent_at?: string | null;
          permission_level?: Database["public"]["Enums"]["permission_level"];
          phone?: string | null;
          photo_path?: string | null;
          programme?: string | null;
          show_phone?: boolean;
          silat_level_id?: string | null;
          status?: Database["public"]["Enums"]["member_status"];
          student_id?: string | null;
          updated_at?: string;
          year_of_study?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_silat_level_id_fkey";
            columns: ["silat_level_id"];
            isOneToOne: false;
            referencedRelation: "silat_levels";
            referencedColumns: ["id"];
          },
        ];
      };
      settings: {
        Row: {
          attendance_warning_threshold: number;
          checkin_close_minutes_after: number;
          checkin_open_minutes_before: number;
          class_days: number[];
          class_end_time: string;
          class_start_time: string;
          created_at: string;
          default_venue: string;
          id: string;
          late_after_minutes: number;
          singleton: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attendance_warning_threshold?: number;
          checkin_close_minutes_after?: number;
          checkin_open_minutes_before?: number;
          class_days?: number[];
          class_end_time?: string;
          class_start_time?: string;
          created_at?: string;
          default_venue?: string;
          id?: string;
          late_after_minutes?: number;
          singleton?: boolean;
          updated_at?: string;
        };
        Update: {
          attendance_warning_threshold?: number;
          checkin_close_minutes_after?: number;
          checkin_open_minutes_before?: number;
          class_days?: number[];
          class_end_time?: string;
          class_start_time?: string;
          created_at?: string;
          default_venue?: string;
          id?: string;
          late_after_minutes?: number;
          singleton?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      silat_levels: {
        Row: {
          created_at: string;
          display_order: number;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_order?: number;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_order?: number;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      terms: {
        Row: {
          created_at: string;
          end_date: string;
          id: string;
          is_current: boolean;
          name: string;
          start_date: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_date: string;
          id?: string;
          is_current?: boolean;
          name: string;
          start_date: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          end_date?: string;
          id?: string;
          is_current?: boolean;
          name?: string;
          start_date?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      title_assignments: {
        Row: {
          created_at: string;
          id: string;
          profile_id: string;
          term_id: string;
          title_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          profile_id: string;
          term_id: string;
          title_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          profile_id?: string;
          term_id?: string;
          title_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "title_assignments_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "title_assignments_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "title_assignments_title_id_fkey";
            columns: ["title_id"];
            isOneToOne: false;
            referencedRelation: "titles";
            referencedColumns: ["id"];
          },
        ];
      };
      titles: {
        Row: {
          active: boolean;
          bureau: string | null;
          created_at: string;
          display_order: number;
          id: string;
          name_en: string;
          name_ms: string;
          parent_title_id: string | null;
          permission_level: Database["public"]["Enums"]["permission_level"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          bureau?: string | null;
          created_at?: string;
          display_order?: number;
          id?: string;
          name_en: string;
          name_ms: string;
          parent_title_id?: string | null;
          permission_level?: Database["public"]["Enums"]["permission_level"];
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          bureau?: string | null;
          created_at?: string;
          display_order?: number;
          id?: string;
          name_en?: string;
          name_ms?: string;
          parent_title_id?: string | null;
          permission_level?: Database["public"]["Enums"]["permission_level"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "titles_parent_title_id_fkey";
            columns: ["parent_title_id"];
            isOneToOne: false;
            referencedRelation: "titles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      approve_member: { Args: { p_profile_id: string }; Returns: undefined };
      assert_can_manage: {
        Args: {
          min_level: Database["public"]["Enums"]["permission_level"];
          p_profile_id: string;
        };
        Returns: undefined;
      };
      current_permission: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["permission_level"];
      };
      current_term_id: { Args: Record<PropertyKey, never>; Returns: string };
      directory_members: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_url: string;
          email: string;
          full_name: string;
          id: string;
          phone: string;
          photo_path: string;
          programme: string;
          silat_level_id: string;
          status: Database["public"]["Enums"]["member_status"];
          year_of_study: number;
        }[];
      };
      effective_permission_of: {
        Args: { p_profile_id: string };
        Returns: Database["public"]["Enums"]["permission_level"];
      };
      has_permission: {
        Args: { min_level: Database["public"]["Enums"]["permission_level"] };
        Returns: boolean;
      };
      reject_member: { Args: { p_profile_id: string }; Returns: undefined };
      set_base_permission: {
        Args: {
          p_level: Database["public"]["Enums"]["permission_level"];
          p_profile_id: string;
        };
        Returns: undefined;
      };
      set_current_term: { Args: { p_term_id: string }; Returns: undefined };
      set_member_status: {
        Args: {
          p_profile_id: string;
          p_status: Database["public"]["Enums"]["member_status"];
        };
        Returns: undefined;
      };
      set_silat_level: {
        Args: { p_profile_id: string; p_silat_level_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      member_status: "pending" | "active" | "alumni" | "suspended";
      permission_level: "viewer" | "member" | "trainer" | "exco" | "exco_admin" | "super_admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      member_status: ["pending", "active", "alumni", "suspended"],
      permission_level: ["viewer", "member", "trainer", "exco", "exco_admin", "super_admin"],
    },
  },
} as const;
