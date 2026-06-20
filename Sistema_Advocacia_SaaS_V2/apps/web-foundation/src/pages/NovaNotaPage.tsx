import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CreateNfInput } from '../state/nfLifecycle/types'

export function NovaNotaPage({ onCreate }: { onCreate: (v: CreateNfInput) => void }) {
  const navigate = useNavigate()
  const [tomador, setTomador] = useState('')
  const [documento, setDocumento] = useState('')
  const [servico, setServico] = useState('')
  const [codigoServico, setCodigoServico] = useState('')
  const [valor, setValor] = useState('0')
  const [competencia, setCompetencia] = useState('2026-04')
  const [municipio, setMunicipio] = useState('3550308')
  const [tenant] = useState('Exeq Contabilidade SP')

  function submit(e: FormEvent) {
    e.preventDefault()
    onCreate({
      id: `NF-${Date.now().toString().slice(-6)}`,
      tenant,
      tomador,
      documento,
      servico,
      codigoServico,
      valor: Number(valor),
      competencia,
      municipio,
    })
    navigate('/notas')
  }

  return (
    <section className="shell-page">
      <h2 className="shell-page__title">Nova nota (prototipo)</h2>
      <p className="shell-page__desc">Validacao local para UX. Validacao final e no backend.</p>
      <form onSubmit={submit} className="form-grid-proto">
        <div className="form-card"><label>Tomador<input required value={tomador} onChange={(e) => setTomador(e.target.value)} /></label></div>
        <div className="form-card"><label>CPF/CNPJ tomador<input required value={documento} onChange={(e) => setDocumento(e.target.value)} /></label></div>
        <div className="form-card"><label>Descricao do servico<input required value={servico} onChange={(e) => setServico(e.target.value)} /></label></div>
        <div className="form-card"><label>Codigo do servico<input required value={codigoServico} onChange={(e) => setCodigoServico(e.target.value)} /></label></div>
        <div className="form-card"><label>Valor<input required type="number" min="0.01" step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} /></label></div>
        <div className="form-card"><label>Competencia<input required value={competencia} onChange={(e) => setCompetencia(e.target.value)} /></label></div>
        <div className="form-card"><label>Municipio IBGE<input required value={municipio} onChange={(e) => setMunicipio(e.target.value)} /></label></div>
        <div className="form-card form-card--full">
          <div className="form-actions">
            <button className="btn-cyan" type="submit">Salvar rascunho</button>
          </div>
        </div>
      </form>
    </section>
  )
}
