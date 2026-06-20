import type { NfLifecycleGateway } from './gateway'
import type { CreateNfInput, NfItem, TransitionAction } from './types'

/**
 * Pronto para plug de BFF:
 * - list      -> GET    /bff/nf-lifecycle/issues
 * - create    -> POST   /bff/nf-lifecycle/issues
 * - transition-> POST   /bff/nf-lifecycle/issues/:id/actions
 */
export function createBffNfLifecycleGateway(baseUrl = '/bff'): NfLifecycleGateway {
  return {
    async list(): Promise<NfItem[]> {
      const r = await fetch(`${baseUrl}/nf-lifecycle/issues`, { credentials: 'include' })
      if (!r.ok) {
        throw new Error(`nf_list_failed:${r.status}`)
      }
      const d = (await r.json()) as { items: NfItem[] }
      return d.items ?? []
    },

    async create(input: CreateNfInput): Promise<NfItem> {
      const r = await fetch(`${baseUrl}/nf-lifecycle/issues`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
      if (!r.ok) {
        throw new Error(`nf_create_failed:${r.status}`)
      }
      const d = (await r.json()) as { item: NfItem }
      return d.item
    },

    async transition(id: string, action: TransitionAction): Promise<NfItem> {
      const r = await fetch(`${baseUrl}/nf-lifecycle/issues/${encodeURIComponent(id)}/actions`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (!r.ok) {
        throw new Error(`nf_transition_failed:${r.status}`)
      }
      const d = (await r.json()) as { item: NfItem }
      return d.item
    },
  }
}

