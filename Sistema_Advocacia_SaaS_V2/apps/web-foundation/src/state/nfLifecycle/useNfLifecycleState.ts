import { useCallback, useEffect, useState } from 'react'
import type { NfLifecycleGateway } from './gateway'
import type { CreateNfInput, NfItem, TransitionAction } from './types'
import { mockNfLifecycleGateway } from './mockGateway'

export function useNfLifecycleState(gateway: NfLifecycleGateway = mockNfLifecycleGateway) {
  const [notas, setNotas] = useState<NfItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        setLoading(true)
        setError(null)
        const rows = await gateway.list()
        if (!active) return
        setNotas(rows)
      } catch (e) {
        if (!active) return
        setError(e instanceof Error ? e.message : 'nf_list_unknown')
      } finally {
        if (!active) return
        setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [gateway])

  const createNota = useCallback(async (input: CreateNfInput) => {
    const created = await gateway.create(input)
    setNotas((prev) => [created, ...prev])
  }, [gateway])

  const transitionNota = useCallback(async (id: string, action: TransitionAction) => {
    const updated = await gateway.transition(id, action)
    setNotas((prev) => prev.map((item) => (item.id === id ? updated : item)))
  }, [gateway])

  return { notas, createNota, transitionNota, loading, error }
}
