'use client'

import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { createClient } from '@/lib/supabase/client'
import type { ReembolsoObra, StatusReembolso } from '@/lib/types/database'
import { CORES_STATUS_REEMBOLSO, STATUS_REEMBOLSO } from '@/lib/utils/cores'
import { BadgeSelecionavel } from '@/components/ui/BadgeSelecionavel'
import { ComprovantePdfSlot } from './ComprovantePdfSlot'
import { formatarData, hojeISO } from '@/lib/utils/data'
import { formatarMoeda, formatarMesReferencia, mesReferencia } from '@/lib/utils/moeda'

type ProjetoOpcao = { id: string; nome: string }

const GRID_COLUNAS =
  'grid items-center gap-x-3 ' +
  'grid-cols-[10px_minmax(0,1fr)_108px_92px_132px_132px_96px_96px_96px_20px]'

function ordenar(lista: ReembolsoObra[]): ReembolsoObra[] {
  return [...lista].sort((a, b) => {
    if (a.data !== b.data) return a.data < b.data ? 1 : -1
    return a.created_at < b.created_at ? 1 : -1
  })
}

export function ReembolsosClient({
  reembolsosIniciais,
  projetos,
  isEditor,
}: {
  reembolsosIniciais: ReembolsoObra[]
  projetos: ProjetoOpcao[]
  isEditor: boolean
}) {
  const supabase = createClient()
  const [itens, setItens] = useState<ReembolsoObra[]>(ordenar(reembolsosIniciais))
  const [mostrarForm, setMostrarForm] = useState(false)
  const [criando, setCriando] = useState(false)
  const [novoProjetoId, setNovoProjetoId] = useState('')
  const [novaData, setNovaData] = useState(hojeISO())
  const [erro, setErro] = useState('')

  const projetosPorId = useMemo(() => new Map(projetos.map((p) => [p.id, p.nome])), [projetos])
  const opcoesProjeto = useMemo(() => [...projetos].sort((a, b) => a.nome.localeCompare(b.nome)), [projetos])

  // Total gasto do mês = tudo com "data" naquele mês, sem deslocar nada.
  // Dentro desse total, cada pedido entra num dos 3 baldes (sem previsão
  // preenchida, usa a própria data do pedido como estimativa):
  //  - Recebido depois: a previsão caiu num mês diferente do mês do
  //    lançamento (ex.: gasto em novembro, previsão em dezembro) — fica
  //    "recebido depois" pra sempre nessa linha, mesmo que a previsão já
  //    tenha passado.
  //  - Dentro do MESMO mês do lançamento, compara com hoje: se a previsão
  //    já passou, é "Recebido"; se ainda não chegou, é "A receber no mês".
  // Por isso total gasto = recebido + a receber no mês + recebido depois
  // sempre.
  const resumoMensal = useMemo(() => {
    const hoje = hojeISO()
    const porMes = new Map<
      string,
      { totalGasto: number; recebido: number; aReceberNoMes: number; recebidoDepois: number }
    >()
    for (const r of itens) {
      const mes = mesReferencia(r.data)
      const atual = porMes.get(mes) ?? { totalGasto: 0, recebido: 0, aReceberNoMes: 0, recebidoDepois: 0 }
      atual.totalGasto += r.valor
      const previsao = r.data_previsao_pagamento ?? r.data
      if (mesReferencia(previsao) !== mes) atual.recebidoDepois += r.valor
      else if (previsao < hoje) atual.recebido += r.valor
      else atual.aReceberNoMes += r.valor
      porMes.set(mes, atual)
    }
    return Array.from(porMes.entries())
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([mes, valores]) => ({ mes, ...valores }))
  }, [itens])

  async function criarReembolso() {
    if (!novoProjetoId) {
      setErro('Escolha a obra.')
      return
    }
    setErro('')
    setCriando(true)
    const { data, error } = await supabase
      .from('reembolsos_obra')
      .insert({
        projeto_id: novoProjetoId,
        data: novaData || hojeISO(),
      })
      .select()
      .single()
    setCriando(false)
    if (error) {
      setErro(error.message)
      return
    }
    setItens((prev) => ordenar([data as ReembolsoObra, ...prev]))
    setMostrarForm(false)
    setNovoProjetoId('')
    setNovaData(hojeISO())
  }

  function atualizarLocal(id: string, patch: Partial<Omit<ReembolsoObra, 'id' | 'created_at'>>) {
    setItens((prev) => ordenar(prev.map((r) => (r.id === id ? { ...r, ...patch } : r))))
  }

  async function salvarCampo(id: string, patch: Partial<Omit<ReembolsoObra, 'id' | 'created_at' | 'valor'>>) {
    atualizarLocal(id, patch)
    const { error } = await supabase.from('reembolsos_obra').update(patch).eq('id', id)
    if (error) alert(`Erro ao salvar: ${error.message}`)
  }

  // "valor" é calculado pelo banco (soma dos 3 comprovantes) — depois de
  // gravar o valor do comprovante, busca a linha de volta pra pegar o total
  // já recalculado em vez de tentar somar isso aqui também.
  async function salvarValorComprovante(
    id: string,
    campo: 'valor_ida' | 'valor_volta' | 'valor_casa',
    novoValor: number
  ) {
    const patch: Partial<Pick<ReembolsoObra, 'valor_ida' | 'valor_volta' | 'valor_casa'>> = { [campo]: novoValor }
    const { data, error } = await supabase
      .from('reembolsos_obra')
      .update(patch)
      .eq('id', id)
      .select()
      .single()
    if (error) {
      alert(`Erro ao salvar: ${error.message}`)
      return
    }
    atualizarLocal(id, data as ReembolsoObra)
  }

  function alterarStatus(id: string, novoStatus: StatusReembolso) {
    const atual = itens.find((r) => r.id === id)
    const data_recebimento =
      novoStatus === 'recebido' ? (atual?.data_recebimento ?? hojeISO()) : null
    salvarCampo(id, { status: novoStatus, data_recebimento })
  }

  async function excluir(reembolso: ReembolsoObra) {
    if (!confirm('Excluir este pedido de reembolso e os comprovantes anexados?')) return
    const caminhos = [
      reembolso.comprovante_ida_storage,
      reembolso.comprovante_volta_storage,
      reembolso.comprovante_casa_storage,
    ].filter((c): c is string => !!c)
    if (caminhos.length) await supabase.storage.from('reembolsos-obras').remove(caminhos)
    const { error } = await supabase.from('reembolsos_obra').delete().eq('id', reembolso.id)
    if (error) {
      alert(`Erro ao excluir: ${error.message}`)
      return
    }
    setItens((prev) => prev.filter((r) => r.id !== reembolso.id))
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Reembolsos de Obra</h1>
          <p className="text-sm text-gray-500">
            Controle dos pedidos de reembolso de viagem a obra e seus comprovantes.
          </p>
        </div>
        {isEditor && (
          <button
            onClick={() => setMostrarForm((v) => !v)}
            className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            {mostrarForm ? 'Cancelar' : '+ Novo pedido'}
          </button>
        )}
      </div>

      {mostrarForm && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium uppercase tracking-wide text-gray-400">Obra</label>
            <select
              value={novoProjetoId}
              onChange={(e) => setNovoProjetoId(e.target.value)}
              className="min-w-[14rem] rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            >
              <option value="">Selecione...</option>
              {opcoesProjeto.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium uppercase tracking-wide text-gray-400">Data</label>
            <input
              type="date"
              value={novaData}
              onChange={(e) => setNovaData(e.target.value)}
              className="rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            />
          </div>
          <button
            onClick={criarReembolso}
            disabled={criando}
            className="rounded-md bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {criando ? 'Criando...' : 'Adicionar'}
          </button>
          {erro && <p className="text-sm text-red-600">{erro}</p>}
        </div>
      )}

      {resumoMensal.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-gray-400">
            O total gasto do mês soma pela data do pedido. Previsão num mês diferente do lançamento vira
            &quot;recebido depois&quot;. Dentro do mesmo mês: já passou de hoje vira &quot;recebido&quot;, ainda não
            chegou vira &quot;a receber no mês&quot; — sem previsão preenchida, usa a própria data do pedido.
          </p>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-[11px] font-medium uppercase tracking-wide text-gray-400">
                  <th className="px-4 py-2.5">Mês</th>
                  <th className="px-4 py-2.5">Total gasto</th>
                  <th className="px-4 py-2.5">Recebido</th>
                  <th className="px-4 py-2.5">A receber no mês</th>
                  <th className="px-4 py-2.5">Recebido depois</th>
                </tr>
              </thead>
              <tbody>
                {resumoMensal.map((r) => (
                  <tr key={r.mes} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2 font-medium text-gray-900">{formatarMesReferencia(r.mes)}</td>
                    <td className="px-4 py-2 text-gray-700">{formatarMoeda(r.totalGasto)}</td>
                    <td className="px-4 py-2 text-green-700">{formatarMoeda(r.recebido)}</td>
                    <td className="px-4 py-2 text-blue-700">{formatarMoeda(r.aReceberNoMes)}</td>
                    <td className="px-4 py-2 text-amber-700">{formatarMoeda(r.recebidoDepois)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {itens.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-500">Nenhum pedido de reembolso registrado ainda.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
          <div className="min-w-[1064px]">
            <div
              className={clsx(
                GRID_COLUNAS,
                'border-b border-gray-200 px-4 pb-2 pt-3 text-[11px] font-semibold tracking-wide text-gray-400 uppercase'
              )}
            >
              <span />
              <span>Projeto</span>
              <span className="pl-[11px]">Status</span>
              <span>Valor total</span>
              <span className="text-center">Data</span>
              <span className="text-center">Previsão</span>
              <span className="pl-[5px]">Ida</span>
              <span className="pl-[5px]">Volta</span>
              <span className="pl-[5px]">Casa</span>
              <span />
            </div>

            {itens.map((r) => (
              <div key={r.id} className={clsx(GRID_COLUNAS, 'border-b border-gray-50 px-4 py-2.5 last:border-0')}>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: CORES_STATUS_REEMBOLSO[r.status].hex }}
                />

                <span className="min-w-0 truncate text-sm font-medium text-gray-900" title={projetosPorId.get(r.projeto_id)}>
                  {projetosPorId.get(r.projeto_id) ?? 'Obra não encontrada'}
                </span>

                <span className="min-w-0">
                  <BadgeSelecionavel<StatusReembolso>
                    valor={r.status}
                    opcoes={STATUS_REEMBOLSO}
                    cores={CORES_STATUS_REEMBOLSO}
                    isEditor={isEditor}
                    onSelecionar={(novo) => alterarStatus(r.id, novo)}
                  />
                </span>

                <span className="truncate text-xs font-medium text-gray-700">{formatarMoeda(r.valor)}</span>

                <span
                  className="min-w-0"
                  title={r.status === 'recebido' && r.data_recebimento ? `Recebido em ${formatarData(r.data_recebimento)}` : undefined}
                >
                  {isEditor ? (
                    <input
                      type="date"
                      key={`data-${r.id}`}
                      defaultValue={r.data}
                      onChange={(e) => salvarCampo(r.id, { data: e.target.value || hojeISO() })}
                      className="mx-auto block rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-gray-600 hover:border-gray-300 focus:border-teal-400 focus:bg-white focus:outline-none"
                    />
                  ) : (
                    <span className="block truncate text-center text-xs text-gray-600">{formatarData(r.data)}</span>
                  )}
                </span>

                <span className="min-w-0">
                  {isEditor ? (
                    <input
                      type="date"
                      key={`previsao-${r.id}`}
                      defaultValue={r.data_previsao_pagamento ?? ''}
                      onChange={(e) => salvarCampo(r.id, { data_previsao_pagamento: e.target.value || null })}
                      className="mx-auto block rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-gray-600 hover:border-gray-300 focus:border-teal-400 focus:bg-white focus:outline-none"
                    />
                  ) : (
                    <span className="block truncate text-center text-xs text-gray-600">
                      {r.data_previsao_pagamento ? formatarData(r.data_previsao_pagamento) : '—'}
                    </span>
                  )}
                </span>

                <ComprovantePdfSlot
                  reembolsoId={r.id}
                  slot="ida"
                  label="Ida p/ obra"
                  caminho={r.comprovante_ida_storage}
                  valor={r.valor_ida}
                  isEditor={isEditor}
                  onChange={(novo) => salvarCampo(r.id, { comprovante_ida_storage: novo })}
                  onChangeValor={(novo) => salvarValorComprovante(r.id, 'valor_ida', novo)}
                />
                <ComprovantePdfSlot
                  reembolsoId={r.id}
                  slot="volta"
                  label="Volta da obra"
                  caminho={r.comprovante_volta_storage}
                  valor={r.valor_volta}
                  isEditor={isEditor}
                  onChange={(novo) => salvarCampo(r.id, { comprovante_volta_storage: novo })}
                  onChangeValor={(novo) => salvarValorComprovante(r.id, 'valor_volta', novo)}
                />
                <ComprovantePdfSlot
                  reembolsoId={r.id}
                  slot="casa"
                  label="Ida/volta p/ casa"
                  caminho={r.comprovante_casa_storage}
                  valor={r.valor_casa}
                  isEditor={isEditor}
                  onChange={(novo) => salvarCampo(r.id, { comprovante_casa_storage: novo })}
                  onChangeValor={(novo) => salvarValorComprovante(r.id, 'valor_casa', novo)}
                />

                {isEditor ? (
                  <button
                    onClick={() => excluir(r)}
                    className="shrink-0 text-gray-300 hover:text-red-600"
                    aria-label="Excluir pedido"
                  >
                    ✕
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
