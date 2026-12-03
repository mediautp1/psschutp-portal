export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      attendance: {
        Row: {
          checked_in_at: string | null;
          created_at: string;
          excuse_reason: string | null;
          id: string;
          marked_by: string | null;
          method: Database["public"]["Enums"]["attendance_method"];
          profile_id: string;
          session_id: string;
          status: Database["public"]["Enums"]["attendance_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          checked_in_at?: string | null;
          created_at?: string;
          excuse_reason?: string | null;
          id?: string;
          marked_by?: string | null;
          method: Database["public"]["Enums"]["attendance_method"];
          profile_id: string;
          session_id: string;
          status: Database["public"]["Enums"]["attendance_status"];
          updated_at?: string;
        };
        Update: {
          checked_in_at?: string | null;
          created_at?: string;
          excuse_reason?: string | null;
          id?: string;
          marked_by?: string | null;
          method?: Database["public"]["Enums"]["attendance_method"];
          profile_id?: string;
          session_id?: string;
          status?: Database["public"]["Enums"]["attendance_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_marked_by_fkey";
            columns: ["marked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "class_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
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
      class_sessions: {
        Row: {
          cancel_reason: string | null;
          closed_at: string | null;
          created_at: string;
          created_by: string | null;
          date: string;
          end_time: string;
          ends_at: string;
          id: string;
          kind: Database["public"]["Enums"]["session_kind"];
          opened_at: string | null;
          qr_secret: string;
          start_time: string;
          starts_at: string;
          status: Database["public"]["Enums"]["session_status"];
          term_id: string | null;
          updated_at: string;
          venue: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_reason?: string | null;
          closed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          date: string;
          end_time: string;
          ends_at: string;
          id?: string;
          kind?: Database["public"]["Enums"]["session_kind"];
          opened_at?: string | null;
          qr_secret?: string;
          start_time: string;
          starts_at: string;
          status?: Database["public"]["Enums"]["session_status"];
          term_id?: string | null;
          updated_at?: string;
          venue: string;
        };
        Update: {
          cancel_reason?: string | null;
          closed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          date?: string;
          end_time?: string;
          ends_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["session_kind"];
          opened_at?: string | null;
          qr_secret?: string;
          start_time?: string;
          starts_at?: string;
          status?: Database["public"]["Enums"]["session_status"];
          term_id?: string | null;
          updated_at?: string;
          venue?: string;
        };
        Relationships: [
          {
            foreignKeyName: "class_sessions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_sessions_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      member_notifications: {
        Row: {
          attempts: number;
          body: string;
          created_at: string;
          id: string;
          profile_id: string;
          sent_at: string | null;
          title: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          body: string;
          created_at?: string;
          id?: string;
          profile_id: string;
          sent_at?: string | null;
          title: string;
          url?: string;
        };
        Update: {
          attempts?: number;
          body?: string;
          created_at?: string;
          id?: string;
          profile_id?: string;
          sent_at?: string | null;
          title?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "member_notifications_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_outbox: {
        Row: {
          attempts: number;
          created_at: string;
          id: string;
          post_id: string;
          sent_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          id?: string;
          post_id: string;
          sent_at?: string | null;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          id?: string;
          post_id?: string;
          sent_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "notification_outbox_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: true;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
      performance_media: {
        Row: {
          created_at: string;
          display_order: number;
          height: number;
          id: string;
          performance_id: string;
          storage_path: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_order?: number;
          height: number;
          id?: string;
          performance_id: string;
          storage_path: string;
          width: number;
        };
        Update: {
          created_at?: string;
          display_order?: number;
          height?: number;
          id?: string;
          performance_id?: string;
          storage_path?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "performance_media_performance_id_fkey";
            columns: ["performance_id"];
            isOneToOne: false;
            referencedRelation: "performances";
            referencedColumns: ["id"];
          },
        ];
      };
      performance_participants: {
        Row: {
          computed_points: number | null;
          created_at: string;
          id: string;
          part: Database["public"]["Enums"]["performance_part"];
          performance_id: string;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          computed_points?: number | null;
          created_at?: string;
          id?: string;
          part: Database["public"]["Enums"]["performance_part"];
          performance_id: string;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          computed_points?: number | null;
          created_at?: string;
          id?: string;
          part?: Database["public"]["Enums"]["performance_part"];
          performance_id?: string;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "performance_participants_performance_id_fkey";
            columns: ["performance_id"];
            isOneToOne: false;
            referencedRelation: "performances";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "performance_participants_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      performances: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          created_at: string;
          created_by: string | null;
          date: string;
          id: string;
          name: string;
          organiser: string | null;
          placing: number | null;
          review_note: string | null;
          status: Database["public"]["Enums"]["review_status"];
          submitted_at: string | null;
          submitted_by: string | null;
          type: Database["public"]["Enums"]["performance_type"];
          updated_at: string;
          venue: string | null;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          date: string;
          id?: string;
          name: string;
          organiser?: string | null;
          placing?: number | null;
          review_note?: string | null;
          status?: Database["public"]["Enums"]["review_status"];
          submitted_at?: string | null;
          submitted_by?: string | null;
          type?: Database["public"]["Enums"]["performance_type"];
          updated_at?: string;
          venue?: string | null;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          date?: string;
          id?: string;
          name?: string;
          organiser?: string | null;
          placing?: number | null;
          review_note?: string | null;
          status?: Database["public"]["Enums"]["review_status"];
          submitted_at?: string | null;
          submitted_by?: string | null;
          type?: Database["public"]["Enums"]["performance_type"];
          updated_at?: string;
          venue?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "performances_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "performances_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "performances_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      point_rules: {
        Row: {
          active: boolean;
          activity_key: string;
          created_at: string;
          id: string;
          label_en: string;
          label_ms: string;
          max_adjust: number;
          min_adjust: number;
          points: number;
          source: Database["public"]["Enums"]["point_source"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          activity_key: string;
          created_at?: string;
          id?: string;
          label_en: string;
          label_ms: string;
          max_adjust?: number;
          min_adjust?: number;
          points: number;
          source: Database["public"]["Enums"]["point_source"];
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          activity_key?: string;
          created_at?: string;
          id?: string;
          label_en?: string;
          label_ms?: string;
          max_adjust?: number;
          min_adjust?: number;
          points?: number;
          source?: Database["public"]["Enums"]["point_source"];
          updated_at?: string;
        };
        Relationships: [];
      };
      points_ledger: {
        Row: {
          approved_by: string | null;
          awarded_by: string | null;
          created_at: string;
          id: string;
          points: number;
          profile_id: string;
          reason: string | null;
          reverses_id: string | null;
          source_id: string | null;
          source_type: Database["public"]["Enums"]["ledger_source"];
          term_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          approved_by?: string | null;
          awarded_by?: string | null;
          created_at?: string;
          id?: string;
          points: number;
          profile_id: string;
          reason?: string | null;
          reverses_id?: string | null;
          source_id?: string | null;
          source_type: Database["public"]["Enums"]["ledger_source"];
          term_id?: string | null;
        };
        Update: {
          approved_by?: string | null;
          awarded_by?: string | null;
          created_at?: string;
          id?: string;
          points?: number;
          profile_id?: string;
          reason?: string | null;
          reverses_id?: string | null;
          source_id?: string | null;
          source_type?: Database["public"]["Enums"]["ledger_source"];
          term_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "points_ledger_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_awarded_by_fkey";
            columns: ["awarded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_reverses_id_fkey";
            columns: ["reverses_id"];
            isOneToOne: true;
            referencedRelation: "points_ledger";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_ledger_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      points_statements: {
        Row: {
          entry_count: number;
          generated_at: string;
          id: string;
          lifetime_total: number;
          member_name: string;
          profile_id: string;
          signed_by: string | null;
          term_id: string | null;
          term_name: string | null;
          term_total: number;
        };
        ComputedFields: never;
        Insert: {
          entry_count: number;
          generated_at?: string;
          id?: string;
          lifetime_total: number;
          member_name: string;
          profile_id: string;
          signed_by?: string | null;
          term_id?: string | null;
          term_name?: string | null;
          term_total: number;
        };
        Update: {
          entry_count?: number;
          generated_at?: string;
          id?: string;
          lifetime_total?: number;
          member_name?: string;
          profile_id?: string;
          signed_by?: string | null;
          term_id?: string | null;
          term_name?: string | null;
          term_total?: number;
        };
        Relationships: [
          {
            foreignKeyName: "points_statements_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_statements_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      post_comments: {
        Row: {
          body: string;
          created_at: string;
          hidden: boolean;
          id: string;
          post_id: string;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          hidden?: boolean;
          id?: string;
          post_id: string;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          hidden?: boolean;
          id?: string;
          post_id?: string;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_comments_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      post_media: {
        Row: {
          created_at: string;
          display_order: number;
          height: number;
          id: string;
          post_id: string;
          storage_path: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_order?: number;
          height: number;
          id?: string;
          post_id: string;
          storage_path: string;
          width: number;
        };
        Update: {
          created_at?: string;
          display_order?: number;
          height?: number;
          id?: string;
          post_id?: string;
          storage_path?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "post_media_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
      post_reactions: {
        Row: {
          created_at: string;
          id: string;
          post_id: string;
          profile_id: string;
          type: Database["public"]["Enums"]["reaction_type"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          post_id: string;
          profile_id: string;
          type: Database["public"]["Enums"]["reaction_type"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          post_id?: string;
          profile_id?: string;
          type?: Database["public"]["Enums"]["reaction_type"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_reactions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      posts: {
        Row: {
          audience: Database["public"]["Enums"]["post_audience"];
          author_id: string | null;
          body: string;
          category: Database["public"]["Enums"]["post_category"];
          created_at: string;
          hidden: boolean;
          id: string;
          pinned: boolean;
          program_id: string | null;
          publish_at: string | null;
          published_at: string | null;
          status: Database["public"]["Enums"]["post_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: Database["public"]["Enums"]["post_audience"];
          author_id?: string | null;
          body: string;
          category?: Database["public"]["Enums"]["post_category"];
          created_at?: string;
          hidden?: boolean;
          id?: string;
          pinned?: boolean;
          program_id?: string | null;
          publish_at?: string | null;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["post_status"];
          updated_at?: string;
        };
        Update: {
          audience?: Database["public"]["Enums"]["post_audience"];
          author_id?: string | null;
          body?: string;
          category?: Database["public"]["Enums"]["post_category"];
          created_at?: string;
          hidden?: boolean;
          id?: string;
          pinned?: boolean;
          program_id?: string | null;
          publish_at?: string | null;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["post_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "posts_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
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
      program_roles: {
        Row: {
          computed_points: number | null;
          created_at: string;
          effort: Database["public"]["Enums"]["effort_level"];
          id: string;
          note: string | null;
          profile_id: string;
          program_id: string;
          role_key: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          computed_points?: number | null;
          created_at?: string;
          effort?: Database["public"]["Enums"]["effort_level"];
          id?: string;
          note?: string | null;
          profile_id: string;
          program_id: string;
          role_key: string;
          updated_at?: string;
        };
        Update: {
          computed_points?: number | null;
          created_at?: string;
          effort?: Database["public"]["Enums"]["effort_level"];
          id?: string;
          note?: string | null;
          profile_id?: string;
          program_id?: string;
          role_key?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "program_roles_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "program_roles_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "program_roles_role_key_fkey";
            columns: ["role_key"];
            isOneToOne: false;
            referencedRelation: "point_rules";
            referencedColumns: ["activity_key"];
          },
        ];
      };
      programs: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          created_at: string;
          created_by: string | null;
          description: string | null;
          director_id: string;
          end_date: string;
          id: string;
          name: string;
          review_note: string | null;
          start_date: string;
          status: Database["public"]["Enums"]["review_status"];
          submitted_at: string | null;
          submitted_by: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          director_id: string;
          end_date: string;
          id?: string;
          name: string;
          review_note?: string | null;
          start_date: string;
          status?: Database["public"]["Enums"]["review_status"];
          submitted_at?: string | null;
          submitted_by?: string | null;
          updated_at?: string;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          director_id?: string;
          end_date?: string;
          id?: string;
          name?: string;
          review_note?: string | null;
          start_date?: string;
          status?: Database["public"]["Enums"]["review_status"];
          submitted_at?: string | null;
          submitted_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "programs_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "programs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "programs_director_id_fkey";
            columns: ["director_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "programs_submitted_by_fkey";
            columns: ["submitted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          profile_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      rate_limit_events: {
        Row: {
          action: string;
          at: string;
          id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          at?: string;
          id?: string;
          profile_id: string;
        };
        Update: {
          action?: string;
          at?: string;
          id?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rate_limit_events_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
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
      attendance_summary: {
        Row: {
          absent: number | null;
          attendance_pct: number | null;
          current_streak: number | null;
          excused: number | null;
          late: number | null;
          present: number | null;
          profile_id: string | null;
          sessions_held: number | null;
          term_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "attendance_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "class_sessions_term_id_fkey";
            columns: ["term_id"];
            isOneToOne: false;
            referencedRelation: "terms";
            referencedColumns: ["id"];
          },
        ];
      };
      member_points_summary: {
        Row: {
          class_total: number | null;
          lifetime_total: number | null;
          other_total: number | null;
          performance_total: number | null;
          profile_id: string | null;
          program_total: number | null;
          term_total: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "points_ledger_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      post_comment_counts: {
        Row: {
          count: number | null;
          post_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
      post_reaction_counts: {
        Row: {
          count: number | null;
          post_id: string | null;
          type: Database["public"]["Enums"]["reaction_type"] | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      approve_member: { Args: { p_profile_id: string }; Returns: undefined };
      approve_performance: {
        Args: { p_note?: string; p_performance_id: string };
        Returns: number;
      };
      approve_program: {
        Args: { p_note?: string; p_program_id: string };
        Returns: number;
      };
      assert_can_manage: {
        Args: {
          min_level: Database["public"]["Enums"]["permission_level"];
          p_profile_id: string;
        };
        Returns: undefined;
      };
      auto_close_sessions: { Args: Record<PropertyKey, never>; Returns: number };
      award_class_points: {
        Args: { p_attendance_id: string };
        Returns: undefined;
      };
      can_edit_post: { Args: { p_post_id: string }; Returns: boolean };
      can_post_to: {
        Args: {
          p_audience: Database["public"]["Enums"]["post_audience"];
          p_program_id: string;
        };
        Returns: boolean;
      };
      can_run_sessions: { Args: Record<PropertyKey, never>; Returns: boolean };
      can_see_program: { Args: { p_program_id: string }; Returns: boolean };
      cancel_session: {
        Args: { p_reason: string; p_session_id: string };
        Returns: undefined;
      };
      check_in: { Args: { p_payload: string }; Returns: Json };
      close_session: { Args: { p_session_id: string }; Returns: undefined };
      close_session_internal: {
        Args: { p_session_id: string };
        Returns: undefined;
      };
      create_extra_session: {
        Args: {
          p_date: string;
          p_end: string;
          p_start: string;
          p_venue: string;
        };
        Returns: string;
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
      generate_class_sessions: { Args: { p_days?: number }; Returns: number };
      has_permission: {
        Args: { min_level: Database["public"]["Enums"]["permission_level"] };
        Returns: boolean;
      };
      is_program_director: { Args: { p_program_id: string }; Returns: boolean };
      issue_points_statement: {
        Args: Record<PropertyKey, never>;
        Returns: {
          entry_count: number;
          generated_at: string;
          id: string;
          lifetime_total: number;
          member_name: string;
          profile_id: string;
          signed_by: string | null;
          term_id: string | null;
          term_name: string | null;
          term_total: number;
        };
        SetofOptions: {
          from: "*";
          to: "points_statements";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      leaderboard: {
        Args: { p_all_time?: boolean; p_limit?: number; p_year?: number };
        Returns: {
          avatar_url: string;
          full_name: string;
          is_me: boolean;
          photo_path: string;
          points: number;
          profile_id: string;
          rank: number;
          year_of_study: number;
        }[];
      };
      manual_adjust: {
        Args: { p_points: number; p_profile_id: string; p_reason: string };
        Returns: string;
      };
      mark_attendance: {
        Args: {
          p_profile_id: string;
          p_reason?: string;
          p_session_id: string;
          p_status: Database["public"]["Enums"]["attendance_status"];
        };
        Returns: undefined;
      };
      member_cards: {
        Args: { p_ids: string[] };
        Returns: {
          avatar_url: string;
          full_name: string;
          id: string;
          photo_path: string;
        }[];
      };
      member_push_subscriptions: {
        Args: { p_profile_id: string };
        Returns: {
          auth: string;
          endpoint: string;
          p256dh: string;
        }[];
      };
      myt: { Args: { p_date: string; p_time: string }; Returns: string };
      myt_today: { Args: Record<PropertyKey, never>; Returns: string };
      open_session: { Args: { p_session_id: string }; Returns: undefined };
      performance_points: {
        Args: {
          p_part: Database["public"]["Enums"]["performance_part"];
          p_placing: number;
        };
        Returns: {
          bonus_key: string;
          bonus_points: number;
          part_key: string;
          part_points: number;
        }[];
      };
      program_role_points: {
        Args: {
          p_effort: Database["public"]["Enums"]["effort_level"];
          p_role_key: string;
        };
        Returns: number;
      };
      publish_scheduled_posts: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      push_recipients: {
        Args: { p_post_id: string };
        Returns: {
          auth: string;
          endpoint: string;
          p256dh: string;
        }[];
      };
      qr_signature: {
        Args: { p_secret: string; p_session_id: string; p_window: number };
        Returns: string;
      };
      qr_window: { Args: Record<PropertyKey, never>; Returns: number };
      reject_member: { Args: { p_profile_id: string }; Returns: undefined };
      request_push_dispatch: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      return_performance: {
        Args: { p_note: string; p_performance_id: string; p_reject?: boolean };
        Returns: undefined;
      };
      return_program: {
        Args: { p_note: string; p_program_id: string; p_reject?: boolean };
        Returns: undefined;
      };
      reverse_entry: {
        Args: { p_ledger_id: string; p_reason: string };
        Returns: string;
      };
      reverse_performance: {
        Args: { p_performance_id: string; p_reason: string };
        Returns: undefined;
      };
      reverse_program: {
        Args: { p_program_id: string; p_reason: string };
        Returns: undefined;
      };
      review_set_effort: {
        Args: {
          p_effort: Database["public"]["Enums"]["effort_level"];
          p_role_id: string;
        };
        Returns: undefined;
      };
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string };
        Returns: undefined;
      };
      session_qr: { Args: { p_session_id: string }; Returns: Json };
      set_base_permission: {
        Args: {
          p_level: Database["public"]["Enums"]["permission_level"];
          p_profile_id: string;
        };
        Returns: undefined;
      };
      set_comment_hidden: {
        Args: { p_comment_id: string; p_hidden: boolean };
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
      set_review_bypass: { Args: { p_on: boolean }; Returns: undefined };
      set_silat_level: {
        Args: { p_profile_id: string; p_silat_level_id: string };
        Returns: undefined;
      };
      submit_performance: {
        Args: { p_performance_id: string };
        Returns: undefined;
      };
      submit_program: { Args: { p_program_id: string }; Returns: undefined };
      term_for_date: { Args: { p_date: string }; Returns: string };
      update_session: {
        Args: {
          p_end: string;
          p_session_id: string;
          p_start: string;
          p_venue: string;
        };
        Returns: undefined;
      };
      verify_points_statement: {
        Args: { p_id: string };
        Returns: {
          entry_count: number;
          generated_at: string;
          lifetime_total: number;
          member_name: string;
          signed_by: string;
          term_name: string;
          term_total: number;
        }[];
      };
    };
    Enums: {
      attendance_method: "qr" | "manual";
      attendance_status: "present" | "late" | "excused" | "absent";
      effort_level: "below" | "met" | "exceeded";
      ledger_source: "class" | "program" | "performance" | "bonus" | "manual" | "reversal";
      member_status: "pending" | "active" | "alumni" | "suspended";
      performance_part: "lead" | "performer" | "reserve" | "crew";
      performance_type: "rasmi" | "pertandingan" | "demonstrasi" | "kebudayaan";
      permission_level: "viewer" | "member" | "trainer" | "exco" | "exco_admin" | "super_admin";
      point_source: "class" | "program" | "performance" | "bonus";
      post_audience: "all" | "exco" | "program";
      post_category: "latihan" | "program" | "persembahan" | "makluman" | "pencapaian";
      post_status: "draft" | "scheduled" | "published";
      reaction_type: "like" | "love" | "salute" | "fire";
      review_status: "planning" | "active" | "submitted" | "approved" | "rejected";
      session_kind: "regular" | "extra";
      session_status: "scheduled" | "open" | "closed" | "cancelled";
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
      attendance_method: ["qr", "manual"],
      attendance_status: ["present", "late", "excused", "absent"],
      effort_level: ["below", "met", "exceeded"],
      ledger_source: ["class", "program", "performance", "bonus", "manual", "reversal"],
      member_status: ["pending", "active", "alumni", "suspended"],
      performance_part: ["lead", "performer", "reserve", "crew"],
      performance_type: ["rasmi", "pertandingan", "demonstrasi", "kebudayaan"],
      permission_level: ["viewer", "member", "trainer", "exco", "exco_admin", "super_admin"],
      point_source: ["class", "program", "performance", "bonus"],
      post_audience: ["all", "exco", "program"],
      post_category: ["latihan", "program", "persembahan", "makluman", "pencapaian"],
      post_status: ["draft", "scheduled", "published"],
      reaction_type: ["like", "love", "salute", "fire"],
      review_status: ["planning", "active", "submitted", "approved", "rejected"],
      session_kind: ["regular", "extra"],
      session_status: ["scheduled", "open", "closed", "cancelled"],
    },
  },
} as const;
