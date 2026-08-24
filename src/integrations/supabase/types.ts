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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: Database["public"]["Enums"]["app_role"] | null
          created_at: string
          id: string
          metadata: Json | null
          target_id: string | null
          target_table: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          scopes: string[]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      appointments: {
        Row: {
          appointment_date: string
          booked_by: string | null
          booked_by_role: Database["public"]["Enums"]["app_role"] | null
          created_at: string
          doctor_id: string
          id: string
          notes: string | null
          patient_id: string | null
          previous_date: string | null
          previous_time_slot: string | null
          reason: string | null
          reminder_sent_at: string | null
          reschedule_count: number
          service_id: string | null
          status: Database["public"]["Enums"]["appointment_status"]
          time_slot: string
          token_number: number | null
          updated_at: string
          walkin_name: string | null
          walkin_phone: string | null
        }
        Insert: {
          appointment_date: string
          booked_by?: string | null
          booked_by_role?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          doctor_id: string
          id?: string
          notes?: string | null
          patient_id?: string | null
          previous_date?: string | null
          previous_time_slot?: string | null
          reason?: string | null
          reminder_sent_at?: string | null
          reschedule_count?: number
          service_id?: string | null
          status?: Database["public"]["Enums"]["appointment_status"]
          time_slot: string
          token_number?: number | null
          updated_at?: string
          walkin_name?: string | null
          walkin_phone?: string | null
        }
        Update: {
          appointment_date?: string
          booked_by?: string | null
          booked_by_role?: Database["public"]["Enums"]["app_role"] | null
          created_at?: string
          doctor_id?: string
          id?: string
          notes?: string | null
          patient_id?: string
          previous_date?: string | null
          previous_time_slot?: string | null
          reason?: string | null
          reminder_sent_at?: string | null
          reschedule_count?: number
          service_id?: string | null
          status?: Database["public"]["Enums"]["appointment_status"]
          time_slot?: string
          token_number?: number | null
          updated_at?: string
          walkin_name?: string | null
          walkin_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      branch_working_hours: {
        Row: {
          branch_id: string
          close_time: string | null
          created_at: string
          id: string
          is_closed: boolean
          open_time: string | null
          updated_at: string
          weekday: number
        }
        Insert: {
          branch_id: string
          close_time?: string | null
          created_at?: string
          id?: string
          is_closed?: boolean
          open_time?: string | null
          updated_at?: string
          weekday: number
        }
        Update: {
          branch_id?: string
          close_time?: string | null
          created_at?: string
          id?: string
          is_closed?: boolean
          open_time?: string | null
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "branch_working_hours_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          address: string | null
          code: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          phone: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          code?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          code?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          audience: string
          channel: Database["public"]["Enums"]["message_channel"]
          created_at: string
          created_by: string | null
          failed_count: number
          id: string
          name: string
          scheduled_at: string | null
          sent_at: string | null
          sent_count: number
          status: Database["public"]["Enums"]["campaign_status"]
          template_id: string | null
          total_recipients: number
          updated_at: string
        }
        Insert: {
          audience?: string
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          created_by?: string | null
          failed_count?: number
          id?: string
          name: string
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number
          status?: Database["public"]["Enums"]["campaign_status"]
          template_id?: string | null
          total_recipients?: number
          updated_at?: string
        }
        Update: {
          audience?: string
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          created_by?: string | null
          failed_count?: number
          id?: string
          name?: string
          scheduled_at?: string | null
          sent_at?: string | null
          sent_count?: number
          status?: Database["public"]["Enums"]["campaign_status"]
          template_id?: string | null
          total_recipients?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_queue: {
        Row: {
          avg_minutes: number
          current_token: number
          doctor_id: string
          id: string
          is_paused: boolean
          last_reset_reason: string | null
          pause_reason: string | null
          queue_date: string
          updated_at: string
        }
        Insert: {
          avg_minutes?: number
          current_token?: number
          doctor_id: string
          id?: string
          is_paused?: boolean
          last_reset_reason?: string | null
          pause_reason?: string | null
          queue_date: string
          updated_at?: string
        }
        Update: {
          avg_minutes?: number
          current_token?: number
          doctor_id?: string
          id?: string
          is_paused?: boolean
          last_reset_reason?: string | null
          pause_reason?: string | null
          queue_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinic_queue_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      clinical_notes: {
        Row: {
          appointment_id: string
          created_at: string
          doctor_id: string
          id: string
          notes: string | null
          patient_id: string
          prescription: string | null
          updated_at: string
        }
        Insert: {
          appointment_id: string
          created_at?: string
          doctor_id: string
          id?: string
          notes?: string | null
          patient_id: string
          prescription?: string | null
          updated_at?: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          doctor_id?: string
          id?: string
          notes?: string | null
          patient_id?: string
          prescription?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinical_notes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_notes_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_notes_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          branch_id: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      doctors: {
        Row: {
          bio: string | null
          consultation_fee: number
          created_at: string
          id: string
          is_active: boolean
          leave_dates: Json
          name: string
          photo_url: string | null
          profile_id: string | null
          slug: string
          specialization: Database["public"]["Enums"]["doctor_specialization"]
          updated_at: string
          working_hours: Json
          years_experience: number
        }
        Insert: {
          bio?: string | null
          consultation_fee?: number
          created_at?: string
          id?: string
          is_active?: boolean
          leave_dates?: Json
          name: string
          photo_url?: string | null
          profile_id?: string | null
          slug: string
          specialization?: Database["public"]["Enums"]["doctor_specialization"]
          updated_at?: string
          working_hours?: Json
          years_experience?: number
        }
        Update: {
          bio?: string | null
          consultation_fee?: number
          created_at?: string
          id?: string
          is_active?: boolean
          leave_dates?: Json
          name?: string
          photo_url?: string | null
          profile_id?: string | null
          slug?: string
          specialization?: Database["public"]["Enums"]["doctor_specialization"]
          updated_at?: string
          working_hours?: Json
          years_experience?: number
        }
        Relationships: [
          {
            foreignKeyName: "doctors_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      holidays: {
        Row: {
          branch_id: string | null
          created_at: string
          holiday_date: string
          id: string
          is_recurring: boolean
          notes: string | null
          title: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          holiday_date: string
          id?: string
          is_recurring?: boolean
          notes?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          holiday_date?: string
          id?: string
          is_recurring?: boolean
          notes?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "holidays_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          barcode: string | null
          category: string
          created_at: string
          expiry_date: string | null
          id: string
          is_active: boolean
          location: string | null
          name: string
          quantity: number
          reorder_level: number
          sku: string | null
          supplier_id: string | null
          unit: string
          unit_cost: number
          updated_at: string
        }
        Insert: {
          barcode?: string | null
          category?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          name: string
          quantity?: number
          reorder_level?: number
          sku?: string | null
          supplier_id?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          category?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          name?: string
          quantity?: number
          reorder_level?: number
          sku?: string | null
          supplier_id?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          appointment_id: string | null
          created_at: string
          id: string
          issued_by: string | null
          notes: string | null
          patient_id: string
          payment_method: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          updated_at: string
        }
        Insert: {
          amount?: number
          appointment_id?: string | null
          created_at?: string
          id?: string
          issued_by?: string | null
          notes?: string | null
          patient_id: string
          payment_method?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          created_at?: string
          id?: string
          issued_by?: string | null
          notes?: string | null
          patient_id?: string
          payment_method?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      login_history: {
        Row: {
          created_at: string
          email: string | null
          id: string
          ip_address: string | null
          location: string | null
          reason: string | null
          success: boolean
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          location?: string | null
          reason?: string | null
          success?: boolean
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          location?: string | null
          reason?: string | null
          success?: boolean
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      message_logs: {
        Row: {
          body: string | null
          campaign_id: string | null
          channel: Database["public"]["Enums"]["message_channel"]
          created_at: string
          error: string | null
          id: string
          recipient: string
          sent_at: string | null
          status: string
          subject: string | null
          template_id: string | null
          user_id: string | null
        }
        Insert: {
          body?: string | null
          campaign_id?: string | null
          channel: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          error?: string | null
          id?: string
          recipient: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_id?: string | null
          user_id?: string | null
        }
        Update: {
          body?: string | null
          campaign_id?: string | null
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          error?: string | null
          id?: string
          recipient?: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_logs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_logs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          channel: Database["public"]["Enums"]["message_channel"]
          created_at: string
          id: string
          is_active: boolean
          name: string
          subject: string | null
          updated_at: string
          variables: string[]
        }
        Insert: {
          body: string
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          subject?: string | null
          updated_at?: string
          variables?: string[]
        }
        Update: {
          body?: string
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          subject?: string | null
          updated_at?: string
          variables?: string[]
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          message: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_files: {
        Row: {
          bytes: number | null
          created_at: string
          id: string
          kind: string
          mime_type: string | null
          patient_id: string
          public_id: string | null
          resource_type: string | null
          title: string
          treatment_id: string | null
          uploaded_by: string | null
          url: string
        }
        Insert: {
          bytes?: number | null
          created_at?: string
          id?: string
          kind?: string
          mime_type?: string | null
          patient_id: string
          public_id?: string | null
          resource_type?: string | null
          title: string
          treatment_id?: string | null
          uploaded_by?: string | null
          url: string
        }
        Update: {
          bytes?: number | null
          created_at?: string
          id?: string
          kind?: string
          mime_type?: string | null
          patient_id?: string
          public_id?: string | null
          resource_type?: string | null
          title?: string
          treatment_id?: string | null
          uploaded_by?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_files_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_files_treatment_id_fkey"
            columns: ["treatment_id"]
            isOneToOne: false
            referencedRelation: "treatments"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          allergies: string | null
          blood_group: string | null
          chronic_conditions: string | null
          created_at: string
          current_medications: string | null
          date_of_birth: string | null
          emergency_contact: string | null
          gender: string | null
          id: string
          is_returning: boolean
          medical_history: string | null
          profile_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          allergies?: string | null
          blood_group?: string | null
          chronic_conditions?: string | null
          created_at?: string
          current_medications?: string | null
          date_of_birth?: string | null
          emergency_contact?: string | null
          gender?: string | null
          id?: string
          is_returning?: boolean
          medical_history?: string | null
          profile_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          allergies?: string | null
          blood_group?: string | null
          chronic_conditions?: string | null
          created_at?: string
          current_medications?: string | null
          date_of_birth?: string | null
          emergency_contact?: string | null
          gender?: string | null
          id?: string
          is_returning?: boolean
          medical_history?: string | null
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          notify_email: boolean
          notify_inapp: boolean
          notify_sms: boolean
          notify_whatsapp: boolean
          phone: string | null
          sms_number: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          is_active?: boolean
          notify_email?: boolean
          notify_inapp?: boolean
          notify_sms?: boolean
          notify_whatsapp?: boolean
          phone?: string | null
          sms_number?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          notify_email?: boolean
          notify_inapp?: boolean
          notify_sms?: boolean
          notify_whatsapp?: boolean
          phone?: string | null
          sms_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      purchase_order_items: {
        Row: {
          created_at: string
          description: string
          id: string
          item_id: string | null
          purchase_order_id: string
          quantity: number
          received_quantity: number
          unit_cost: number
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          item_id?: string | null
          purchase_order_id: string
          quantity?: number
          received_quantity?: number
          unit_cost?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          item_id?: string | null
          purchase_order_id?: string
          quantity?: number
          received_quantity?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          created_at: string
          created_by: string | null
          expected_date: string | null
          id: string
          notes: string | null
          po_number: string
          received_date: string | null
          status: Database["public"]["Enums"]["po_status"]
          supplier_id: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expected_date?: string | null
          id?: string
          notes?: string | null
          po_number: string
          received_date?: string | null
          status?: Database["public"]["Enums"]["po_status"]
          supplier_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expected_date?: string | null
          id?: string
          notes?: string | null
          po_number?: string
          received_date?: string | null
          status?: Database["public"]["Enums"]["po_status"]
          supplier_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          branch_id: string | null
          capacity: number
          created_at: string
          department_id: string | null
          id: string
          is_active: boolean
          kind: string
          name: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          capacity?: number
          created_at?: string
          department_id?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          name: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          capacity?: number
          created_at?: string
          department_id?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooms_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rooms_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          duration_minutes: number
          icon: string | null
          id: string
          is_active: boolean
          price_max: number | null
          price_min: number | null
          short_description: string | null
          sort_order: number
          span: string | null
          tint: string | null
          title: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          icon?: string | null
          id: string
          is_active?: boolean
          price_max?: number | null
          price_min?: number | null
          short_description?: string | null
          sort_order?: number
          span?: string | null
          tint?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          price_max?: number | null
          price_min?: number | null
          short_description?: string | null
          sort_order?: number
          span?: string | null
          tint?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          move_type: Database["public"]["Enums"]["stock_move_type"]
          quantity: number
          reason: string | null
          reference: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          move_type: Database["public"]["Enums"]["stock_move_type"]
          quantity: number
          reason?: string | null
          reference?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          move_type?: Database["public"]["Enums"]["stock_move_type"]
          quantity?: number
          reason?: string | null
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          contact_person: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tooth_records: {
        Row: {
          condition: Database["public"]["Enums"]["tooth_condition"]
          created_at: string
          created_by: string | null
          doctor_id: string | null
          id: string
          note: string | null
          patient_id: string
          recorded_on: string
          surface: string | null
          tooth_number: number
          updated_at: string
        }
        Insert: {
          condition?: Database["public"]["Enums"]["tooth_condition"]
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          id?: string
          note?: string | null
          patient_id: string
          recorded_on?: string
          surface?: string | null
          tooth_number: number
          updated_at?: string
        }
        Update: {
          condition?: Database["public"]["Enums"]["tooth_condition"]
          created_at?: string
          created_by?: string | null
          doctor_id?: string | null
          id?: string
          note?: string | null
          patient_id?: string
          recorded_on?: string
          surface?: string | null
          tooth_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooth_records_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooth_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_events: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          status: Database["public"]["Enums"]["treatment_status"] | null
          treatment_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["treatment_status"] | null
          treatment_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["treatment_status"] | null
          treatment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_events_treatment_id_fkey"
            columns: ["treatment_id"]
            isOneToOne: false
            referencedRelation: "treatments"
            referencedColumns: ["id"]
          },
        ]
      }
      treatments: {
        Row: {
          appointment_id: string | null
          completed_on: string | null
          cost: number | null
          created_at: string
          description: string | null
          doctor_id: string | null
          id: string
          patient_id: string
          started_on: string | null
          status: Database["public"]["Enums"]["treatment_status"]
          title: string
          tooth_ref: string | null
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          completed_on?: string | null
          cost?: number | null
          created_at?: string
          description?: string | null
          doctor_id?: string | null
          id?: string
          patient_id: string
          started_on?: string | null
          status?: Database["public"]["Enums"]["treatment_status"]
          title: string
          tooth_ref?: string | null
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          completed_on?: string | null
          cost?: number | null
          created_at?: string
          description?: string | null
          doctor_id?: string | null
          id?: string
          patient_id?: string
          started_on?: string | null
          status?: Database["public"]["Enums"]["treatment_status"]
          title?: string
          tooth_ref?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatments_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      user_2fa: {
        Row: {
          confirmed_at: string | null
          created_at: string
          id: string
          is_enabled: boolean
          method: string
          recovery_codes_hash: string[] | null
          secret_ciphertext: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          method?: string
          recovery_codes_hash?: string[] | null
          secret_ciphertext?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          method?: string
          recovery_codes_hash?: string[] | null
          secret_ciphertext?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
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
      user_sessions: {
        Row: {
          created_at: string
          device_label: string | null
          id: string
          ip_address: string | null
          last_seen_at: string
          revoked_at: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          device_label?: string | null
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          revoked_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      hero_slides: {
        Row: {
          id: string
          title: string
          subtitle: string | null
          image_url: string
          link_url: string | null
          sort_order: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          title: string
          subtitle?: string | null
          image_url: string
          link_url?: string | null
          sort_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          subtitle?: string | null
          image_url?: string
          link_url?: string | null
          sort_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          id: string
          category: string
          description: string
          amount: number
          expense_date: string
          payment_method: string | null
          vendor: string | null
          receipt_url: string | null
          status: string
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          category?: string
          description: string
          amount: number
          expense_date?: string
          payment_method?: string | null
          vendor?: string | null
          receipt_url?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          category?: string
          description?: string
          amount?: number
          expense_date?: string
          payment_method?: string | null
          vendor?: string | null
          receipt_url?: string | null
          status?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      tax_rates: {
        Row: {
          id: string
          name: string
          rate: number
          is_inclusive: boolean
          is_active: boolean
          applies_to: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          rate?: number
          is_inclusive?: boolean
          is_active?: boolean
          applies_to?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          rate?: number
          is_inclusive?: boolean
          is_active?: boolean
          applies_to?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_plans: {
        Row: {
          id: string
          patient_id: string
          total_amount: number
          paid_amount: number
          installment_count: number
          installment_amount: number
          frequency: string
          next_due_date: string | null
          status: string
          description: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          patient_id: string
          total_amount?: number
          paid_amount?: number
          installment_count?: number
          installment_amount?: number
          frequency?: string
          next_due_date?: string | null
          status?: string
          description?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          patient_id?: string
          total_amount?: number
          paid_amount?: number
          installment_count?: number
          installment_amount?: number
          frequency?: string
          next_due_date?: string | null
          status?: string
          description?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "payment_plans_patient_id_fkey", columns: ["patient_id"], referencedRelation: "patients", referencedColumns: ["id"] }
        ]
      }
      payment_plan_installments: {
        Row: {
          id: string
          payment_plan_id: string
          installment_number: number
          amount: number
          due_date: string
          paid_date: string | null
          status: string
          invoice_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          payment_plan_id: string
          installment_number?: number
          amount?: number
          due_date: string
          paid_date?: string | null
          status?: string
          invoice_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          payment_plan_id?: string
          installment_number?: number
          amount?: number
          due_date?: string
          paid_date?: string | null
          status?: string
          invoice_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "payment_plan_installments_payment_plan_id_fkey", columns: ["payment_plan_id"], referencedRelation: "payment_plans", referencedColumns: ["id"] },
          { foreignKeyName: "payment_plan_installments_invoice_id_fkey", columns: ["invoice_id"], referencedRelation: "invoices", referencedColumns: ["id"] }
        ]
      }
      insurance_claims: {
        Row: {
          id: string
          patient_id: string
          invoice_id: string | null
          provider_name: string
          policy_number: string | null
          claim_amount: number
          approved_amount: number | null
          status: string
          submitted_date: string
          resolved_date: string | null
          notes: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          patient_id: string
          invoice_id?: string | null
          provider_name: string
          policy_number?: string | null
          claim_amount?: number
          approved_amount?: number | null
          status?: string
          submitted_date?: string
          resolved_date?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          patient_id?: string
          invoice_id?: string | null
          provider_name?: string
          policy_number?: string | null
          claim_amount?: number
          approved_amount?: number | null
          status?: string
          submitted_date?: string
          resolved_date?: string | null
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "insurance_claims_patient_id_fkey", columns: ["patient_id"], referencedRelation: "patients", referencedColumns: ["id"] },
          { foreignKeyName: "insurance_claims_invoice_id_fkey", columns: ["invoice_id"], referencedRelation: "invoices", referencedColumns: ["id"] }
        ]
      }
      invoice_items: {
        Row: {
          id: string
          invoice_id: string
          description: string
          quantity: number
          unit_price: number
          tax_rate: number
          discount: number
          line_total: number
          created_at: string
        }
        Insert: {
          id?: string
          invoice_id: string
          description: string
          quantity?: number
          unit_price?: number
          tax_rate?: number
          discount?: number
          line_total?: number
          created_at?: string
        }
        Update: {
          id?: string
          invoice_id?: string
          description?: string
          quantity?: number
          unit_price?: number
          tax_rate?: number
          discount?: number
          line_total?: number
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "invoice_items_invoice_id_fkey", columns: ["invoice_id"], referencedRelation: "invoices", referencedColumns: ["id"] }
        ]
      }
      treatment_plans: {
        Row: {
          id: string
          patient_id: string
          doctor_id: string | null
          title: string
          diagnosis: string | null
          total_cost: number
          discount: number
          final_cost: number
          status: string
          notes: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          patient_id: string
          doctor_id?: string | null
          title: string
          diagnosis?: string | null
          total_cost?: number
          discount?: number
          final_cost?: number
          status?: string
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          patient_id?: string
          doctor_id?: string | null
          title?: string
          diagnosis?: string | null
          total_cost?: number
          discount?: number
          final_cost?: number
          status?: string
          notes?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "treatment_plans_patient_id_fkey", columns: ["patient_id"], referencedRelation: "patients", referencedColumns: ["id"] },
          { foreignKeyName: "treatment_plans_doctor_id_fkey", columns: ["doctor_id"], referencedRelation: "doctors", referencedColumns: ["id"] }
        ]
      }
      treatment_plan_steps: {
        Row: {
          id: string
          treatment_plan_id: string
          step_number: number
          title: string
          description: string | null
          cost: number
          appointment_id: string | null
          status: string
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          treatment_plan_id: string
          step_number?: number
          title: string
          description?: string | null
          cost?: number
          appointment_id?: string | null
          status?: string
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          treatment_plan_id?: string
          step_number?: number
          title?: string
          description?: string | null
          cost?: number
          appointment_id?: string | null
          status?: string
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "treatment_plan_steps_treatment_plan_id_fkey", columns: ["treatment_plan_id"], referencedRelation: "treatment_plans", referencedColumns: ["id"] },
          { foreignKeyName: "treatment_plan_steps_appointment_id_fkey", columns: ["appointment_id"], referencedRelation: "appointments", referencedColumns: ["id"] }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      current_user_has_any_role: {
        Args: { _roles: Database["public"]["Enums"]["app_role"][] }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_my_patient: { Args: { _patient_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "superadmin" | "admin" | "doctor" | "receptionist" | "patient"
      appointment_status:
        | "pending"
        | "confirmed"
        | "completed"
        | "cancelled"
        | "no_show"
        | "checked_in"
        | "in_progress"
      campaign_status: "draft" | "scheduled" | "sending" | "sent" | "failed"
      doctor_specialization:
        | "General"
        | "Orthodontics"
        | "Surgery"
        | "Pediatric"
        | "Cosmetic"
        | "Endodontics"
      invoice_status: "unpaid" | "paid" | "partial" | "void"
      message_channel: "email" | "sms" | "whatsapp" | "inapp"
      po_status: "draft" | "ordered" | "partial" | "received" | "cancelled"
      stock_move_type: "in" | "out" | "adjust" | "waste"
      tooth_condition:
        | "healthy"
        | "caries"
        | "missing"
        | "filling"
        | "crown"
        | "root_canal"
        | "extraction"
        | "implant"
        | "bridge"
        | "other"
      treatment_status: "planned" | "in_progress" | "completed" | "cancelled"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["superadmin", "admin", "doctor", "receptionist", "patient"],
      appointment_status: [
        "pending",
        "confirmed",
        "completed",
        "cancelled",
        "no_show",
        "checked_in",
        "in_progress",
      ],
      campaign_status: ["draft", "scheduled", "sending", "sent", "failed"],
      doctor_specialization: [
        "General",
        "Orthodontics",
        "Surgery",
        "Pediatric",
        "Cosmetic",
        "Endodontics",
      ],
      invoice_status: ["unpaid", "paid", "partial", "void"],
      message_channel: ["email", "sms", "whatsapp", "inapp"],
      po_status: ["draft", "ordered", "partial", "received", "cancelled"],
      stock_move_type: ["in", "out", "adjust", "waste"],
      tooth_condition: [
        "healthy",
        "caries",
        "missing",
        "filling",
        "crown",
        "root_canal",
        "extraction",
        "implant",
        "bridge",
        "other",
      ],
      treatment_status: ["planned", "in_progress", "completed", "cancelled"],
    },
  },
} as const
