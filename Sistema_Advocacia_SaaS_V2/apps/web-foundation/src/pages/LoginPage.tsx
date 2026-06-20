import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export function LoginPage({ onAuthed }: { onAuthed: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (err) {
      setError(err.message)
      return
    }
    onAuthed()
  }

  return (
    <div className="login-layout">
      <div className="login-brand">
        <h1 className="login-brand__logo">EXEQ</h1>
        <p className="login-brand__tag">Governanca de Emissao NFS-e</p>
        <p className="login-brand__lead">
          Plataforma para operacao assistida, validacao fiscal em etapas e rastreabilidade completa.
        </p>
      </div>
      <div className="login-panel">
        <form className="login-card stack" onSubmit={onSubmit}>
          <h2 className="shell-page__title">Entrar no sistema</h2>
          <label>
            E-mail
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Senha
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error ? <div className="banner-err">{error}</div> : null}
          <button className="btn-cyan" disabled={loading} type="submit">
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  )
}
