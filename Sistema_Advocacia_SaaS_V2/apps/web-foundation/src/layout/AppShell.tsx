import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom'
import { AuditoriaPage } from '../pages/AuditoriaPage'
import { DashboardPage } from '../pages/DashboardPage'
import { NotaDetalhePage } from '../pages/NotaDetalhePage'
import { NotasPage } from '../pages/NotasPage'
import { NovaNotaPage } from '../pages/NovaNotaPage'
import type { CreateNfInput, NfItem, TransitionAction } from '../state/nfLifecycle/types'

export function AppShell({
  notas,
  onCreate,
  onTransition,
  onSignOut,
}: {
  notas: NfItem[]
  onCreate: (v: CreateNfInput) => void
  onTransition: (id: string, action: TransitionAction) => void
  onSignOut: () => void
}) {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="sidebar__brand">
            <div className="sidebar__logo">EXEQ</div>
            <div className="sidebar__tag">NFS-e Operacional</div>
          </div>
          <nav className="sidebar__nav">
            <NavLink to="/" className={({ isActive }) => `sidebar__link${isActive ? ' sidebar__link--active' : ''}`}>Dashboard</NavLink>
            <NavLink to="/notas" className={({ isActive }) => `sidebar__link${isActive ? ' sidebar__link--active' : ''}`}>Notas fiscais</NavLink>
            <NavLink to="/auditoria" className={({ isActive }) => `sidebar__link${isActive ? ' sidebar__link--active' : ''}`}>Auditoria</NavLink>
          </nav>
        </aside>
        <div className="shell-main">
          <header className="shell-header">
            <div>
              <h1 className="shell-header__title">Exeq · Emissao Governada</h1>
              <p className="shell-header__meta">UX alinhada ao pipeline de validacao, confirmacao e fila</p>
            </div>
            <button className="shell-header__logout" onClick={onSignOut}>Sair</button>
          </header>
          <div className="shell-content">
            <Routes>
              <Route path="/" element={<DashboardPage notas={notas} />} />
              <Route path="/notas" element={<NotasPage notas={notas} />} />
              <Route path="/notas/nova" element={<NovaNotaPage onCreate={onCreate} />} />
              <Route path="/notas/:id" element={<NotaDetalhePage notas={notas} onTransition={onTransition} />} />
              <Route path="/auditoria" element={<AuditoriaPage />} />
            </Routes>
          </div>
        </div>
      </div>
    </BrowserRouter>
  )
}
