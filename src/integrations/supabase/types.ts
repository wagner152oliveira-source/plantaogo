export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      access_requests: {
        Row: {
          avatar_url: string | null;
          category: Database["public"]["Enums"]["user_category"] | null;
          council: string | null;
          cpf: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          phone: string | null;
          reason: string | null;
          requested_role: Database["public"]["Enums"]["app_role"];
          review_notes: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          specialty: string | null;
          status: Database["public"]["Enums"]["request_status"];
          unit_id: string | null;
        };
        Insert: {
          avatar_url?: string | null;
          category?: Database["public"]["Enums"]["user_category"] | null;
          council?: string | null;
          cpf?: string | null;
          created_at?: string;
          email: string;
          full_name: string;
          id?: string;
          phone?: string | null;
          reason?: string | null;
          requested_role?: Database["public"]["Enums"]["app_role"];
          review_notes?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          specialty?: string | null;
          status?: Database["public"]["Enums"]["request_status"];
          unit_id?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          category?: Database["public"]["Enums"]["user_category"] | null;
          council?: string | null;
          cpf?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          phone?: string | null;
          reason?: string | null;
          requested_role?: Database["public"]["Enums"]["app_role"];
          review_notes?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          specialty?: string | null;
          status?: Database["public"]["Enums"]["request_status"];
          unit_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "access_requests_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_name: string | null;
          created_at: string;
          details: Json | null;
          entity: string;
          entity_id: string | null;
          id: string;
          unit_id: string | null;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_name?: string | null;
          created_at?: string;
          details?: Json | null;
          entity: string;
          entity_id?: string | null;
          id?: string;
          unit_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_name?: string | null;
          created_at?: string;
          details?: Json | null;
          entity?: string;
          entity_id?: string | null;
          id?: string;
          unit_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
      collaborators: {
        Row: {
          avatar_url: string | null;
          category: Database["public"]["Enums"]["user_category"] | null;
          council: string | null;
          council_number: string | null;
          cpf: string;
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          phone: string | null;
          specialty: string | null;
          status: Database["public"]["Enums"]["collaborator_status"];
          unit_id: string | null;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          avatar_url?: string | null;
          category?: Database["public"]["Enums"]["user_category"] | null;
          council?: string | null;
          council_number?: string | null;
          cpf: string;
          created_at?: string;
          email?: string | null;
          full_name: string;
          id?: string;
          phone?: string | null;
          specialty?: string | null;
          status?: Database["public"]["Enums"]["collaborator_status"];
          unit_id?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          category?: Database["public"]["Enums"]["user_category"] | null;
          council?: string | null;
          council_number?: string | null;
          cpf?: string;
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id?: string;
          phone?: string | null;
          specialty?: string | null;
          status?: Database["public"]["Enums"]["collaborator_status"];
          unit_id?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "collaborators_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          category: Database["public"]["Enums"]["user_category"] | null;
          council: string | null;
          cpf: string | null;
          created_at: string;
          full_name: string;
          id: string;
          phone: string | null;
          specialty: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          category?: Database["public"]["Enums"]["user_category"] | null;
          council?: string | null;
          cpf?: string | null;
          created_at?: string;
          full_name: string;
          id: string;
          phone?: string | null;
          specialty?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          category?: Database["public"]["Enums"]["user_category"] | null;
          council?: string | null;
          cpf?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          phone?: string | null;
          specialty?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      shift_handoff_requests: {
        Row: {
          claim_note: string | null;
          claimed_at: string | null;
          claimed_by_id: string | null;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          id: string;
          manager_note: string | null;
          reason: string | null;
          requester_id: string;
          shift_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          claim_note?: string | null;
          claimed_at?: string | null;
          claimed_by_id?: string | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          manager_note?: string | null;
          reason?: string | null;
          requester_id: string;
          shift_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          claim_note?: string | null;
          claimed_at?: string | null;
          claimed_by_id?: string | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          manager_note?: string | null;
          reason?: string | null;
          requester_id?: string;
          shift_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shift_handoff_requests_claimed_by_id_fkey";
            columns: ["claimed_by_id"];
            isOneToOne: false;
            referencedRelation: "collaborators";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shift_handoff_requests_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shift_handoff_requests_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "collaborators";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shift_handoff_requests_shift_id_fkey";
            columns: ["shift_id"];
            isOneToOne: false;
            referencedRelation: "shifts";
            referencedColumns: ["id"];
          },
        ];
      };
      shift_imports: {
        Row: {
          created_at: string;
          created_by: string | null;
          details: Json | null;
          error_rows: number;
          file_name: string;
          id: string;
          total_rows: number;
          unit_id: string | null;
          valid_rows: number;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          details?: Json | null;
          error_rows?: number;
          file_name: string;
          id?: string;
          total_rows?: number;
          unit_id?: string | null;
          valid_rows?: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          details?: Json | null;
          error_rows?: number;
          file_name?: string;
          id?: string;
          total_rows?: number;
          unit_id?: string | null;
          valid_rows?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shift_imports_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
      shifts: {
        Row: {
          cancel_reason: string | null;
          collaborator_id: string;
          created_at: string;
          created_by: string | null;
          end_time: string;
          id: string;
          import_id: string | null;
          notes: string | null;
          sector: string;
          shift_date: string;
          shift_type: string;
          source: string;
          start_time: string;
          status: Database["public"]["Enums"]["shift_status"];
          unit_id: string;
          updated_at: string;
        };
        Insert: {
          cancel_reason?: string | null;
          collaborator_id: string;
          created_at?: string;
          created_by?: string | null;
          end_time: string;
          id?: string;
          import_id?: string | null;
          notes?: string | null;
          sector: string;
          shift_date: string;
          shift_type: string;
          source?: string;
          start_time: string;
          status?: Database["public"]["Enums"]["shift_status"];
          unit_id: string;
          updated_at?: string;
        };
        Update: {
          cancel_reason?: string | null;
          collaborator_id?: string;
          created_at?: string;
          created_by?: string | null;
          end_time?: string;
          id?: string;
          import_id?: string | null;
          notes?: string | null;
          sector?: string;
          shift_date?: string;
          shift_type?: string;
          source?: string;
          start_time?: string;
          status?: Database["public"]["Enums"]["shift_status"];
          unit_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shifts_collaborator_id_fkey";
            columns: ["collaborator_id"];
            isOneToOne: false;
            referencedRelation: "collaborators";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shifts_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
      unit_sectors: {
        Row: {
          active: boolean;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          name: string;
          unit_id: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          name: string;
          unit_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          name?: string;
          unit_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "unit_sectors_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
      units: {
        Row: {
          active: boolean;
          address: string | null;
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          address?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          address?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      user_units: {
        Row: {
          created_at: string;
          unit_id: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          unit_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          unit_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_units_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_unit_admin: {
        Args: { _unit_id: string; _user_id: string };
        Returns: boolean;
      };
      normalize_cpf: { Args: { _cpf: string }; Returns: string };
      user_unit_ids: { Args: { _user_id: string }; Returns: string[] };
      users_share_any_unit: {
        Args: { _target_user_id: string; _viewer_id: string };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "admin" | "gestor" | "profissional";
      collaborator_status: "sem_login" | "solicitado" | "ativo";
      request_status: "pendente" | "aprovada" | "recusada";
      shift_status: "ativo" | "cancelado";
      user_category: "medico" | "enfermeiro" | "tecnico_enfermagem" | "fisioterapeuta" | "outro";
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "gestor", "profissional"],
      collaborator_status: ["sem_login", "solicitado", "ativo"],
      request_status: ["pendente", "aprovada", "recusada"],
      shift_status: ["ativo", "cancelado"],
      user_category: ["medico", "enfermeiro", "tecnico_enfermagem", "fisioterapeuta", "outro"],
    },
  },
} as const;
