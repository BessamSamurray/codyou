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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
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
      ad_spend: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          note: string | null
          platform: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          platform: string
          store_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          platform?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_spend_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          store_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      blacklist: {
        Row: {
          created_at: string
          id: string
          phone: string
          reason: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phone: string
          reason?: string | null
          store_id: string
        }
        Update: {
          created_at?: string
          id?: string
          phone?: string
          reason?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blacklist_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_connections: {
        Row: {
          carrier: string
          created_at: string
          id: string
          last_checked_at: string | null
          last_error: string | null
          settings: NonNullable<Json>
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          carrier: string
          created_at?: string
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          settings?: NonNullable<Json>
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          carrier?: string
          created_at?: string
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          settings?: NonNullable<Json>
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrier_connections_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_credentials: {
        Row: {
          connection_id: string
          credentials: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          credentials: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          connection_id?: string
          credentials?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrier_credentials_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "carrier_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      carrier_logs: {
        Row: {
          action: string
          carrier: string
          created_at: string
          id: string
          message: string | null
          order_id: string | null
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          carrier: string
          created_at?: string
          id?: string
          message?: string | null
          order_id?: string | null
          status: string
          store_id: string
        }
        Update: {
          action?: string
          carrier?: string
          created_at?: string
          id?: string
          message?: string | null
          order_id?: string | null
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carrier_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carrier_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string
          customer_phone: string
          id: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          customer_phone: string
          id?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          customer_phone?: string
          id?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_notes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          date: string
          id: string
          note: string | null
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category: string
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          store_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_logs: {
        Row: {
          created_at: string
          error: string | null
          id: string
          order_id: string | null
          payload: Json | null
          source: string
          status: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          order_id?: string | null
          payload?: Json | null
          source: string
          status: string
          store_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          order_id?: string | null
          payload?: Json | null
          source?: string
          status?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "intake_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_logs_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_secrets: {
        Row: {
          integration_id: string
          updated_at: string
          webhook_secret: string
        }
        ComputedFields: never
        Insert: {
          integration_id: string
          updated_at?: string
          webhook_secret: string
        }
        Update: {
          integration_id?: string
          updated_at?: string
          webhook_secret?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_secrets_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          created_at: string
          id: string
          settings: NonNullable<Json>
          status: string
          store_id: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          settings?: NonNullable<Json>
          status?: string
          store_id: string
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          settings?: NonNullable<Json>
          status?: string
          store_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          created_at: string
          from_status: string | null
          id: string
          note: string | null
          order_id: string
          store_id: string
          to_status: string | null
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          order_id: string
          store_id: string
          to_status?: string | null
          type?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          order_id?: string
          store_id?: string
          to_status?: string | null
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          cost: number
          created_at: string
          id: string
          name: string
          order_id: string
          price: number
          product_id: string | null
          quantity: number
          store_id: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          id?: string
          name?: string
          order_id: string
          price?: number
          product_id?: string | null
          quantity?: number
          store_id: string
        }
        Update: {
          cost?: number
          created_at?: string
          id?: string
          name?: string
          order_id?: string
          price?: number
          product_id?: string | null
          quantity?: number
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string | null
          assigned_to: string | null
          carrier: string | null
          commune: string | null
          confirmation_status: string
          created_at: string
          customer_name: string | null
          delivery_price: number
          delivery_type: string
          external_order_id: string | null
          flags: NonNullable<Json>
          id: string
          notes: string | null
          number: string | null
          payload: NonNullable<Json>
          phone: string | null
          return_restock: boolean
          source: string
          status: string
          store_id: string
          total: number
          tracking_number: string | null
          updated_at: string
          wilaya: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          assigned_to?: string | null
          carrier?: string | null
          commune?: string | null
          confirmation_status?: string
          created_at?: string
          customer_name?: string | null
          delivery_price?: number
          delivery_type?: string
          external_order_id?: string | null
          flags?: NonNullable<Json>
          id?: string
          notes?: string | null
          number?: string | null
          payload?: NonNullable<Json>
          phone?: string | null
          return_restock?: boolean
          source?: string
          status?: string
          store_id: string
          total?: number
          tracking_number?: string | null
          updated_at?: string
          wilaya?: string | null
        }
        Update: {
          address?: string | null
          assigned_to?: string | null
          carrier?: string | null
          commune?: string | null
          confirmation_status?: string
          created_at?: string
          customer_name?: string | null
          delivery_price?: number
          delivery_type?: string
          external_order_id?: string | null
          flags?: NonNullable<Json>
          id?: string
          notes?: string | null
          number?: string | null
          payload?: NonNullable<Json>
          phone?: string | null
          return_restock?: boolean
          source?: string
          status?: string
          store_id?: string
          total?: number
          tracking_number?: string | null
          updated_at?: string
          wilaya?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount: number
          carrier: string
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          paid_at: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          carrier?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_at?: string
          store_id: string
        }
        Update: {
          amount?: number
          carrier?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_at?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payouts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          category: string | null
          cost: number
          created_at: string
          id: string
          low_stock_threshold: number
          name: string
          payload: NonNullable<Json>
          price: number
          sku: string | null
          stock: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          cost?: number
          created_at?: string
          id?: string
          low_stock_threshold?: number
          name?: string
          payload?: NonNullable<Json>
          price?: number
          sku?: string | null
          stock?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          cost?: number
          created_at?: string
          id?: string
          low_stock_threshold?: number
          name?: string
          payload?: NonNullable<Json>
          price?: number
          sku?: string | null
          stock?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          language: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          language?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          language?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          endpoint: string
          expiration_time: string | null
          id: string
          p256dh_key: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_key: string
          endpoint: string
          expiration_time?: string | null
          id?: string
          p256dh_key: string
          store_id: string
          updated_at?: string
        }
        Update: {
          auth_key?: string
          endpoint?: string
          expiration_time?: string | null
          id?: string
          p256dh_key?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      shipments: {
        Row: {
          carrier: string
          carrier_key: string | null
          cod_amount: number
          collected: boolean
          collected_at: string | null
          created_at: string
          id: string
          label_url: string | null
          last_error: string | null
          last_synced_at: string | null
          order_id: string
          payout_id: string | null
          provider_id: string | null
          provider_status: string | null
          status: string
          store_id: string
          tracking_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          carrier?: string
          carrier_key?: string | null
          cod_amount?: number
          collected?: boolean
          collected_at?: string | null
          created_at?: string
          id?: string
          label_url?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          order_id: string
          payout_id?: string | null
          provider_id?: string | null
          provider_status?: string | null
          status?: string
          store_id: string
          tracking_number?: string | null
          updated_at?: string
        }
        Update: {
          carrier?: string
          carrier_key?: string | null
          cod_amount?: number
          collected?: boolean
          collected_at?: string | null
          created_at?: string
          id?: string
          label_url?: string | null
          last_error?: string | null
          last_synced_at?: string | null
          order_id?: string
          payout_id?: string | null
          provider_id?: string | null
          provider_status?: string | null
          status?: string
          store_id?: string
          tracking_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "payouts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          change: number
          created_at: string
          created_by: string | null
          id: string
          order_id: string | null
          product_id: string
          reason: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          change: number
          created_at?: string
          created_by?: string | null
          id?: string
          order_id?: string | null
          product_id: string
          reason?: string
          store_id: string
        }
        Update: {
          change?: number
          created_at?: string
          created_by?: string | null
          id?: string
          order_id?: string | null
          product_id?: string
          reason?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_delivery_companies: {
        Row: {
          company: string
          created_at: string
          id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          id?: string
          store_id: string
        }
        Update: {
          company?: string
          created_at?: string
          id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_delivery_companies_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          business_type: string | null
          created_at: string
          id: string
          monthly_orders: string | null
          name: string
          onboarding_completed: boolean
          onboarding_step: number
          owner_id: string
          phone: string | null
          sales_channels: string[]
          team_size: string | null
          updated_at: string
          wilaya: string | null
        }
        ComputedFields: never
        Insert: {
          business_type?: string | null
          created_at?: string
          id?: string
          monthly_orders?: string | null
          name?: string
          onboarding_completed?: boolean
          onboarding_step?: number
          owner_id: string
          phone?: string | null
          sales_channels?: string[]
          team_size?: string | null
          updated_at?: string
          wilaya?: string | null
        }
        Update: {
          business_type?: string | null
          created_at?: string
          id?: string
          monthly_orders?: string | null
          name?: string
          onboarding_completed?: boolean
          onboarding_step?: number
          owner_id?: string
          phone?: string | null
          sales_channels?: string[]
          team_size?: string | null
          updated_at?: string
          wilaya?: string | null
        }
        Relationships: []
      }
      team_invites: {
        Row: {
          created_at: string
          email: string
          id: string
          role: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          role?: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          role?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_invites_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          store_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          store_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          store_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_team_invite: { Args: { p_invite_id: string }; Returns: string }
      adjust_stock:
        | {
            Args: { p_change: number; p_product_id: string; p_reason?: string }
            Returns: number
          }
        | { Args: { p_delta: number; p_product_id: string }; Returns: number }
      create_api_key: {
        Args: { p_name?: string; p_store_id: string }
        Returns: Json
      }
      decline_team_invite: { Args: { p_invite_id: string }; Returns: undefined }
      get_dashboard_daily_series: {
        Args: { _from?: string; _store_id: string; _to?: string }
        Returns: {
          day: string
          delivered_count: number
          profit: number
          sales: number
          total_orders: number
        }[]
      }
      get_dashboard_stats: {
        Args: { _from?: string; _store_id: string; _to?: string }
        Returns: {
          ad_spend: number
          delivery_costs: number
          expenses: number
          net_profit: number
          orders_by_status: Json
          product_costs: number
          revenue: number
          total_orders: number
        }[]
      }
      latest_airtable_sync: {
        Args: { p_store_id: string }
        Returns: {
          created_at: string
          message: string
          status: string
        }[]
      }
      my_pending_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          role: string
          store_id: string
          store_name: string
        }[]
      }
      set_carrier_credentials: {
        Args: {
          p_carrier: string
          p_credentials: Json
          p_settings?: Json
          p_store_id: string
        }
        Returns: string
      }
      set_integration_secret: {
        Args: { p_secret: string; p_store_id: string; p_type: string }
        Returns: undefined
      }
      store_members: {
        Args: { p_store_id: string }
        Returns: {
          display_name: string
          email: string
          joined_at: string
          role: string
          user_id: string
        }[]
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
