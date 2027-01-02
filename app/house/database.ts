
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "certificates": {
                  Row: {
                    "file": string,"given_at": string,"id": string,"kind": string,"original_url": string,"person": string,"resource_key": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "file": string,"given_at"?: string,"id"?: string,"kind": string,"original_url": string,"person": string,"resource_key"?: string | null
                  }
                  Update: {
                    "file"?: string,"given_at"?: string,"id"?: string,"kind"?: string,"original_url"?: string,"person"?: string,"resource_key"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "certificates_person_fkey"
      columns: ["person"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"checkmark_requests": {
                  Row: {
                    "asked_at": string,"decided_at": string | null,"discipline": string,"note": string | null,"person": string,"state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asked_at"?: string,"decided_at"?: string | null,"discipline": string,"note"?: string | null,"person": string,"state"?: string
                  }
                  Update: {
                    "asked_at"?: string,"decided_at"?: string | null,"discipline"?: string,"note"?: string | null,"person"?: string,"state"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkmark_requests_person_fkey"
      columns: ["person"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"checkmarks": {
                  Row: {
                    "discipline": string,"person": string
                  }
                  ComputedFields: never
                  Insert: {
                    "discipline": string,"person": string
                  }
                  Update: {
                    "discipline"?: string,"person"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkmarks_person_fkey"
      columns: ["person"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"disciplines": {
                  Row: {
                    "created_at": string,"id": string,"name_en": string,"name_id": string,"offered": boolean,"place": number,"short_en": string | null,"short_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"name_en": string,"name_id": string,"offered"?: boolean,"place"?: number,"short_en"?: string | null,"short_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name_en"?: string,"name_id"?: string,"offered"?: boolean,"place"?: number,"short_en"?: string | null,"short_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "actor": string | null,"at": string,"detail": string | null,"discipline": string | null,"id": number,"person": string | null,"what": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor"?: string | null,"at"?: string,"detail"?: string | null,"discipline"?: string | null,"id"?: never,"person"?: string | null,"what": string
                  }
                  Update: {
                    "actor"?: string | null,"at"?: string,"detail"?: string | null,"discipline"?: string | null,"id"?: never,"person"?: string | null,"what"?: string
                  }
                  Relationships: [
                    
                  ]
                },"files": {
                  Row: {
                    "checked_at": string,"editable": boolean,"height": number | null,"id": string,"kind": string | null,"missed": number,"pictured": boolean,"resource_key": string | null,"state": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"editable"?: boolean,"height"?: number | null,"id": string,"kind"?: string | null,"missed"?: number,"pictured"?: boolean,"resource_key"?: string | null,"state"?: string,"width"?: number | null
                  }
                  Update: {
                    "checked_at"?: string,"editable"?: boolean,"height"?: number | null,"id"?: string,"kind"?: string | null,"missed"?: number,"pictured"?: boolean,"resource_key"?: string | null,"state"?: string,"width"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"looks_after": {
                  Row: {
                    "discipline": string,"person": string
                  }
                  ComputedFields: never
                  Insert: {
                    "discipline": string,"person": string
                  }
                  Update: {
                    "discipline"?: string,"person"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "looks_after_person_fkey"
      columns: ["person"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["id"]
    }
                  ]
                },"members": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"id": string,"lang": string,"note": string | null,"refused_name": string | null,"role": string,"sent_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"id": string,"lang"?: string,"note"?: string | null,"refused_name"?: string | null,"role"?: string,"sent_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"id"?: string,"lang"?: string,"note"?: string | null,"refused_name"?: string | null,"role"?: string,"sent_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "members_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"post_files": {
                  Row: {
                    "file": string,"moment": number | null,"original_url": string,"place": number,"post": string
                  }
                  ComputedFields: never
                  Insert: {
                    "file": string,"moment"?: number | null,"original_url": string,"place": number,"post": string
                  }
                  Update: {
                    "file"?: string,"moment"?: number | null,"original_url"?: string,"place"?: number,"post"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_files_file_fkey"
      columns: ["file"]
isOneToOne: false
      referencedRelation: "files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_files_post_fkey"
      columns: ["post"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "address": string | null,"author": string,"caption": string | null,"changed_at": string,"client": string | null,"created_at": string,"discipline": string | null,"disciplines": (string)[],"gear": (string)[],"hidden": string | null,"id": string,"lang": string,"place": number,"published_at": string | null,"software": (string)[],"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"author": string,"caption"?: string | null,"changed_at"?: string,"client"?: string | null,"created_at"?: string,"discipline"?: never,"disciplines"?: (string)[],"gear"?: (string)[],"hidden"?: string | null,"id"?: string,"lang"?: string,"place"?: number,"published_at"?: string | null,"software"?: (string)[],"status"?: string
                  }
                  Update: {
                    "address"?: string | null,"author"?: string,"caption"?: string | null,"changed_at"?: string,"client"?: string | null,"created_at"?: string,"discipline"?: never,"disciplines"?: (string)[],"gear"?: (string)[],"hidden"?: string | null,"id"?: string,"lang"?: string,"place"?: number,"published_at"?: string | null,"software"?: (string)[],"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_author_fkey"
      columns: ["author"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "batch": string | null,"disciplines": (string)[],"id": string,"intro": string | null,"intro_lang": string,"name": string | null,"portrait": string | null,"status": string,"updated_at": string,"username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "batch"?: string | null,"disciplines"?: (string)[],"id": string,"intro"?: string | null,"intro_lang"?: string,"name"?: string | null,"portrait"?: string | null,"status"?: string,"updated_at"?: string,"username"?: string | null
                  }
                  Update: {
                    "batch"?: string | null,"disciplines"?: (string)[],"id"?: string,"intro"?: string | null,"intro_lang"?: string,"name"?: string | null,"portrait"?: string | null,"status"?: string,"updated_at"?: string,"username"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"settings": {
                  Row: {
                    "id": boolean,"people_open": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"people_open"?: boolean
                  }
                  Update: {
                    "id"?: boolean,"people_open"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"smiles": {
                  Row: {
                    "person": string | null,"post": string,"visitor": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "person"?: string | null,"post": string,"visitor"?: string | null
                  }
                  Update: {
                    "person"?: string | null,"post"?: string,"visitor"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "smiles_post_fkey"
      columns: ["post"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"tidied": {
                  Row: {
                    "actor": string | null,"after": (string)[],"at": string,"before": (string)[],"id": number,"kind": string,"what": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor"?: string | null,"after"?: (string)[],"at"?: string,"before"?: (string)[],"id"?: never,"kind": string,"what": string
                  }
                  Update: {
                    "actor"?: string | null,"after"?: (string)[],"at"?: string,"before"?: (string)[],"id"?: never,"kind"?: string,"what"?: string
                  }
                  Relationships: [
                    
                  ]
                },"unsuggested": {
                  Row: {
                    "kind": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "kind": string,"name": string
                  }
                  Update: {
                    "kind"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_discipline":
{ Args: { "in_en": string,"in_id": string,"in_short_en": string,"in_short_id": string }; Returns: string
                           },
"answer_checkmark":
{ Args: { "in_discipline": string,"whose": string,"words": string,"yes": boolean }; Returns: undefined
                           },
"approve_page":
{ Args: { "in_batch": string,"person": string }; Returns: undefined
                           },
"ask_checkmark":
{ Args: { "in_discipline": string }; Returns: undefined
                           },
"check_file":
{ Args: { "file": string,"resource_key"?: string }; Returns: {
              "checked_at": string,
"editable": boolean,
"height": number | null,
"id": string,
"kind": string | null,
"missed": number,
"pictured": boolean,
"resource_key": string | null,
"state": string,
"width": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "files"
        isOneToOne: true
        isSetofReturn: false
      } },
"common_kit":
{ Args: Record<PropertyKey, never>; Returns: {
              "kind": string,"name": string
            }[]
                           },
"delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_person":
{ Args: { "seen": string,"whose": string }; Returns: undefined
                           },
"delete_post":
{ Args: { "which": string }; Returns: undefined
                           },
"give_certificate":
{ Args: { "in_file": string,"in_key"?: string,"in_url": string,"whose": string }; Returns: undefined
                           },
"give_checkmark":
{ Args: { "in_discipline": string,"whose": string,"words": string }; Returns: undefined
                           },
"hide_post":
{ Args: { "which": string,"words": string }; Returns: undefined
                           },
"join_names":
{ Args: { "in_kind": string,"in_names": (string)[],"into_name": string }; Returns: undefined
                           },
"keep_smiles":
{ Args: { "in_visitor": string }; Returns: undefined
                           },
"my_smiles":
{ Args: Record<PropertyKey, never>; Returns: {
              "post": string,"times": number
            }[]
                           },
"names_in_use":
{ Args: { "in_kind": string }; Returns: {
              "name": string,"posts": (string)[],"suggested": boolean
            }[]
                           },
"offer_discipline":
{ Args: { "which": string,"yes": boolean }; Returns: undefined
                           },
"order_posts":
{ Args: { "which": (string)[] }; Returns: undefined
                           },
"publish_post":
{ Args: { "which": string }; Returns: string
                           },
"refuse_name":
{ Args: { "person": string,"seen": string }; Returns: undefined
                           },
"rename_discipline":
{ Args: { "in_en": string,"in_id": string,"in_short_en": string,"in_short_id": string,"which": string }; Returns: undefined
                           },
"return_page":
{ Args: { "person": string,"words": string }; Returns: undefined
                           },
"save_post":
{ Args: { "in_caption": string,"in_client": string,"in_discipline": string,"in_files": Json,"in_gear": (string)[],"in_lang": string,"in_software": (string)[],"which": string }; Returns: string
                           } |
{ Args: { "in_caption": string,"in_client": string,"in_disciplines": (string)[],"in_files": Json,"in_gear": (string)[],"in_lang": string,"in_software": (string)[],"which": string }; Returns: string
                           },
"send_page":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"set_batch":
{ Args: { "in_batch": string,"person": string }; Returns: undefined
                           },
"set_looks_after":
{ Args: { "in_disciplines": (string)[],"whose": string }; Returns: undefined
                           },
"set_offline":
{ Args: { "away": boolean,"person": string }; Returns: undefined
                           },
"set_role":
{ Args: { "new_role": string,"person": string }; Returns: undefined
                           },
"show_post":
{ Args: { "which": string }; Returns: undefined
                           },
"site_trouble":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"smile_at":
{ Args: { "in_address": string,"in_author": string,"in_visitor"?: string,"wanted": boolean }; Returns: Record<string, unknown>
                           },
"smiles_at":
{ Args: { "in_address": string,"in_author": string,"in_visitor"?: string }; Returns: Record<string, unknown>
                           },
"suggest_names":
{ Args: { "in_kind": string,"in_names": (string)[],"yes": boolean }; Returns: undefined
                           },
"take_certificate":
{ Args: { "which": string }; Returns: undefined
                           },
"take_checkmark":
{ Args: { "in_discipline": string,"whose": string,"words": string }; Returns: undefined
                           },
"video_key":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"withdraw_post":
{ Args: { "which": string }; Returns: undefined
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
