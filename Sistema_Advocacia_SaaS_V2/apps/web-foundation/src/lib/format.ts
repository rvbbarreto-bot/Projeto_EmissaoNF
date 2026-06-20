export function fmtMoney(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR')
}
