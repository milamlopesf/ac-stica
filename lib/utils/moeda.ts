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

// Recebe uma data (YYYY-MM-DD) e devolve a chave "YYYY-MM" usada pra
// agrupar o resumo mensal. Reembolso lançado depois do dia 15 do mês conta
// pro mês seguinte (fechamento quinzenal).
export function mesReferencia(data: string): string {
  const [anoStr, mesStr, diaStr] = data.split('-')
  let ano = Number(anoStr)
  let mes = Number(mesStr)
  const dia = Number(diaStr)
  if (dia > 15) {
    mes += 1
    if (mes > 12) {
      mes = 1
      ano += 1
    }
  }
  return `${ano}-${String(mes).padStart(2, '0')}`
}

export function formatarMesReferencia(mesRef: string): string {
  const [ano, mes] = mesRef.split('-')
  const indice = Number(mes) - 1
  if (!ano || indice < 0 || indice > 11) return mesRef
  return `${MESES[indice]}/${ano}`
}
