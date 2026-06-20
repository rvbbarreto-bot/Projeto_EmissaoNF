import { useParams } from 'react-router-dom'
import { fmtMoney } from '../lib/format'
import { STATUS_LABEL, type NfItem, type TransitionAction } from '../state/nfLifecycle/types'

export function NotaDetalhePage({
  notas,
  onTransition,
}: {
  notas: NfItem[]
  onTransition: (id: string, action: TransitionAction) => void
}) {
  const { id } = useParams()
  const nota = notas.find((n) => n.id === id)

  if (!nota) {
    return (
      <section className="shell-page">
        <h2 className="shell-page__title">Nota nao encontrada</h2>
      </section>
    )
  }

  return (
    <section className="shell-page">
      <h2 className="shell-page__title">Detalhe da nota {nota.id}</h2>
      <p className="shell-page__desc">Status: {STATUS_LABEL[nota.status]} · tenant: {nota.tenant}</p>
      <div className="dash-mid">
        <article className="dash-panel">
          <h3 className="dash-panel__title">Previa e confirmacao</h3>
          <p className="dash-panel__sub">{nota.tomador} · {fmtMoney(nota.valor)} · codigo {nota.codigoServico}</p>
          <div className="form-actions">
            <button className="btn-secondary" onClick={() => onTransition(nota.id, 'request-client')}>Solicitar confirmacao</button>
            <button className="btn-secondary" onClick={() => onTransition(nota.id, 'confirm-client')}>Cliente confirmou</button>
            <button className="btn-secondary" onClick={() => onTransition(nota.id, 'submit-fiscal')}>Enviar revisao fiscal</button>
            <button className="btn-secondary" onClick={() => onTransition(nota.id, 'approve')}>Aprovar fiscal</button>
            <button className="btn-secondary" onClick={() => onTransition(nota.id, 'enqueue')}>Colocar na fila</button>
            <button className="btn-cyan" onClick={() => onTransition(nota.id, 'process')}>Processar / emitir</button>
            <button className="btn-ghost" onClick={() => onTransition(nota.id, 'invalidate')}>Alterou campo critico</button>
          </div>
        </article>
        <article className="dash-panel">
          <h3 className="dash-panel__title">Timeline</h3>
          <div className="timeline">
            {nota.timeline.map((event, idx) => (
              <div className="timeline__item timeline__item--info" key={`${nota.id}-${idx}`}>
                <span className="timeline__time">{idx + 1}</span>
                <span className="timeline__text">{event}</span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  )
}
