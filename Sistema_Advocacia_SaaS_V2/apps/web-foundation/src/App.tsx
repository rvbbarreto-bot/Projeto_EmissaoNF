import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AppShell } from './layout/AppShell'
import { supabase } from './lib/supabase'
import { LoginPage } from './pages/LoginPage'
import { useNfLifecycleState } from './state/nfLifecycle/useNfLifecycleState'

 

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const { notas, createNota, transitionNota, loading, error } = useNfLifecycleState()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, sess) => setSession(sess))
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) {
    return <p className="boot">Inicializando...</p>
  }

  if (!session) {
    return <LoginPage onAuthed={() => supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null))} />
  }

  if (loading) {
    return <p className="boot">Carregando notas...</p>
  }

  if (error) {
    return (
      <div style={{ margin: '2rem auto', maxWidth: 640 }} className="banner-err">
        Falha ao carregar estado do fluxo NF: {error}
      </div>
    )
  }

  return (
    <AppShell
      notas={notas}
      onCreate={(input) => void createNota(input)}
      onTransition={(id, action) => void transitionNota(id, action)}
      onSignOut={() => void supabase.auth.signOut().then(() => setSession(null))}
    />
  )
}
