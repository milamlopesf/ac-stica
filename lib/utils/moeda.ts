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

// Recebe uma data (YYYY-MM-DD) e devolve a chave "YYYY-MM" (mês em que a
// despesa aconteceu de fato) usada pra agrupar o resumo mensal.
export function mesReferencia(data: string): string {
  return data.slice(0, 7)
}

// Dia do mês (1-31) de uma data "YYYY-MM-DD" — usado pro corte do dia 15
// dentro do resumo mensal (fechamento quinzenal).
export function diaDoMes(data: string): number {
  return Number(data.slice(8, 10))
}

export function formatarMesReferencia(mesRef: string): string {
  const [ano, mes] = mesRef.split('-')
  const indice = Number(mes) - 1
  if (!ano || indice < 0 || indice > 11) return mesRef
  return `${MESES[indice]}/${ano}`
}
