import { NavLink } from 'react-router-dom'
import { fmtDate, fmtMoney } from '../lib/format'
import { STATUS_LABEL, type NfItem } from '../state/nfLifecycle/types'

export function NotasPage({ notas }: { notas: NfItem[] }) {
  return (
    <section className="shell-page">
      <div className="shell-page__head">
        <div>
          <h2 className="shell-page__title">Notas fiscais</h2>
          <p className="shell-page__desc">Fluxo por status com bloqueios de acao por etapa.</p>
        </div>
        <NavLink to="/notas/nova" className="btn-cyan">Nova nota</NavLink>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>NF</th><th>Tomador</th><th>Valor</th><th>Status</th><th>Atualizacao</th><th>Acoes</th></tr></thead>
          <tbody>
            {notas.map((n) => (
              <tr key={n.id}>
                <td>{n.id}</td>
                <td>{n.tomador}</td>
                <td>{fmtMoney(n.valor)}</td>
                <td>{STATUS_LABEL[n.status]}</td>
                <td>{fmtDate(n.updatedAt)}</td>
                <td className="table-actions"><NavLink to={`/notas/${n.id}`}>Detalhar</NavLink></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
