import type { NfItem } from '../state/nfLifecycle/types'

export function DashboardPage({ notas }: { notas: NfItem[] }) {
  const emitidas = notas.filter((n) => n.status === 'ISSUED').length
  const fila = notas.filter((n) => n.status === 'QUEUED_FOR_ISSUE' || n.status === 'PROCESSING').length
  const pendCliente = notas.filter((n) => n.status === 'PENDING_CLIENT_CONFIRMATION').length
  const revisao = notas.filter((n) => n.status === 'PENDING_FISCAL_REVIEW').length

  return (
    <section className="shell-page">
      <h2 className="shell-page__title">Dashboard Operacional</h2>
      <p className="shell-page__desc">Visao do pipeline: cliente, fiscal, fila e emissao.</p>
      <div className="dash-kpi-grid">
        <article className="dash-kpi"><p className="dash-kpi__label">Emitidas</p><p className="dash-kpi__value">{emitidas}</p></article>
        <article className="dash-kpi"><p className="dash-kpi__label">Em fila/processo</p><p className="dash-kpi__value">{fila}</p></article>
        <article className="dash-kpi"><p className="dash-kpi__label">Aguardando cliente</p><p className="dash-kpi__value">{pendCliente}</p></article>
        <article className="dash-kpi"><p className="dash-kpi__label">Revisao fiscal</p><p className="dash-kpi__value">{revisao}</p></article>
      </div>
    </section>
  )
}
