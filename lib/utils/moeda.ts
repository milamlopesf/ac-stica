export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

// Recebe uma data (YYYY-MM-DD) ou já um "mês de referência" (YYYY-MM) e
// devolve a chave "YYYY-MM" usada pra agrupar o resumo mensal.
export function mesReferencia(data: string): string {
  return data.slice(0, 7)
}

export function formatarMesReferencia(mesRef: string): string {
  const [ano, mes] = mesRef.split('-')
  const indice = Number(mes) - 1
  if (!ano || indice < 0 || indice > 11) return mesRef
  return `${MESES[indice]}/${ano}`
}
