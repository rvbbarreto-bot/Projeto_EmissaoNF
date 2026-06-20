import type { CreateNfInput, NfItem, TransitionAction } from './types'

export interface NfLifecycleGateway {
  list(): Promise<NfItem[]>
  create(input: CreateNfInput): Promise<NfItem>
  transition(id: string, action: TransitionAction): Promise<NfItem>
}

