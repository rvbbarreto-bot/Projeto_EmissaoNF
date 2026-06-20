import { INITIAL_NOTAS, reduceTransition } from './mock'
import type { NfLifecycleGateway } from './gateway'
import type { CreateNfInput, NfItem } from './types'

let db: NfItem[] = [...INITIAL_NOTAS]

export const mockNfLifecycleGateway: NfLifecycleGateway = {
  async list() {
    return [...db]
  },

  async create(input: CreateNfInput) {
    const created: NfItem = {
      ...input,
      status: 'DRAFT',
      updatedAt: new Date().toISOString(),
      timeline: ['Rascunho criado'],
    }
    db = [created, ...db]
    return created
  },

  async transition(id, action) {
    const idx = db.findIndex((i) => i.id === id)
    if (idx < 0) {
      throw new Error('nf_not_found')
    }
    const updated = reduceTransition(db[idx], action)
    db = db.map((item, i) => (i === idx ? updated : item))
    return updated
  },
}

export function resetMockNfLifecycleGateway(): void {
  db = [...INITIAL_NOTAS]
}

