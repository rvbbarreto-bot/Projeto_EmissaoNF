/**
 * Espelho parcial do schema V2 para apps TypeScript (Supabase codegen pode substituir).
 * Gerado manualmente a partir de db/migrations — revisar após aplicar migrações.
 */

export type VerticalKey = 'legal' | 'health' | 'generic'
export type TenantStatus = 'trial' | 'active' | 'suspended' | 'churned'
export type FunnelStatus =
  | 'novo_contato'
  | 'conversando'
  | 'consulta_agendada'
  | 'compareceu'
  | 'follow_up'
  | 'fechado'
  | 'perdido'
export type AppointmentStatus = 'agendado' | 'confirmado' | 'compareceu' | 'faltou' | 'cancelado'
export type DiaSemana =
  | 'domingo'
  | 'segunda'
  | 'terca'
  | 'quarta'
  | 'quinta'
  | 'sexta'
  | 'sabado'

export interface Tenant {
  id: string
  slug: string
  legal_name: string
  vertical: VerticalKey
  status: TenantStatus
  settings: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface TenantMembership {
  id: string
  tenant_id: string
  user_id: string
  role: 'owner' | 'admin' | 'member' | 'readonly'
  created_at: string
}

export interface Contact {
  id: string
  tenant_id: string
  nome: string | null
  channel_phone: string
  motivo_contato: string | null
  resumo_conversa: string | null
  status: FunnelStatus
  inicio_atendimento: string | null
  ultima_mensagem: string | null
  external_account_id: string | null
  external_conversation_id: string | null
  external_contact_id: string | null
  external_inbox_id: string | null
  follow_up_1: string | null
  follow_up_2: string | null
  follow_up_3: string | null
  data_agendamento: string | null
  external_appointment_id: string | null
  anotacoes: string | null
  created_at: string
}

export interface ContactAutomationRow extends Contact {
  minutos_ultima_mensagem: number | null
}
