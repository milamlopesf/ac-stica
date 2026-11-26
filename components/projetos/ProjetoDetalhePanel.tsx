'use client'

import { useState } from 'react'
import clsx from 'clsx'
import { createClient } from '@/lib/supabase/client'
import type { Projeto } from '@/lib/types/database'
import { CORES_ETAPA, CORES_STATUS } from '@/lib/utils/cores'
import { formatarData } from '@/lib/utils/data'
import { emitirRelatorioProjeto } from '@/lib/utils/relatorio'
import { Badge } from '@/components/ui/Badge'
import { IconVinculo } from '@/components/ui/IconVinculo'
import { IconRelatorio } from '@/components/ui/IconRelatorio'
import { LogoClienteProjeto } from './LogoClienteProjeto'
import { LogoClienteThumb } from './LogoClienteThumb'
import { FotoPessoaThumb } from './FotoPessoaThumb'
import { normalizarNomePessoa } from '@/lib/utils/pessoas'
import { ProjetoFormModal } from './ProjetoFormModal'
import { AnotacoesTab } from './tabs/AnotacoesTab'
import { ReunioesTab } from './tabs/ReunioesTab'
import { AnexosTab } from './tabs/AnexosTab'
import { HistoricoTab } from './tabs/HistoricoTab'
import { CronogramaTab } from './tabs/CronogramaTab'
import { AvaliacaoProjetistaTab } from './tabs/AvaliacaoProjetistaTab'
import { CalculosTRTab } from './tabs/CalculosTRTab'
import { FluxoTrabalhoTab } from './tabs/FluxoTrabalhoTab'

type Aba =
  | 'fluxo'
  | 'cronograma'
  | 'anotacoes'
  | 'avaliacao'
  | 'reunioes'
  | 'anexos'
  | 'calculos_tr'
  | 'historico'

export function ProjetoDetalhePanel({
  projeto,
  isEditor,
  fotosEquipe,
  diretoresExistentes = [],
  gerentesExistentes = [],
  outrosProjetos = [],
  projetoVinculado,
  onFechar,
  onAtualizado,
  onExcluido,
  onAbrirVinculado,
}: {
  projeto: Projeto
  isEditor: boolean
  fotosEquipe?: Map<string, string>
  diretoresExistentes?: string[]
  gerentesExistentes?: string[]
  outrosProjetos?: Projeto[]
  projetoVinculado?: Projeto
  onFechar: () => void
  onAtualizado: (p: Projeto) => void
  onExcluido: (id: string) => void
  onAbrirVinculado?: (id: string) => void
}) {
  const supabase = createClient()
  const [aba, setAba] = useState<Aba>('anotacoes')
  const [editando, setEditando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)

  const corEtapa = CORES_ETAPA[projeto.etapa]
  const corStatus = CORES_STATUS[projeto.status]
  const fotoDiretor = projeto.diretor ? fotosEquipe?.get(normalizarNomePessoa(projeto.diretor)) ?? null : null
  const fotoGerente = projeto.gerente ? fotosEquipe?.get(normalizarNomePessoa(projeto.gerente)) ?? null : null

  const mostrarAvaliacao = Boolean(projeto.projetista && projeto.projetista !== 'Interno')

  const abas: { id: Aba; label: string }[] = [
    { id: 'fluxo', label: 'Fluxo de Trabalho' },
    { id: 'cronograma', label: 'Cronograma' },
    { id: 'anotacoes', label: 'Anotações' },
    ...(mostrarAvaliacao ? [{ id: 'avaliacao' as const, label: 'Avaliação do Projetista' }] : []),
    { id: 'reunioes', label: 'Atas de Reunião' },
    { id: 'anexos', label: 'Anexos' },
    { id: 'calculos_tr', label: 'Cálculos' },
    { id: 'historico', label: 'Histórico' },
  ]

  async function handleExcluir() {
    if (!confirm(`Excluir o projeto "${projeto.nome}"? Essa ação não pode ser desfeita.`)) return
    setExcluindo(true)
    const { error } = await supabase.from('projetos').delete().eq('id', projeto.id)
    setExcluindo(false)
    if (error) {
      alert(`Erro ao excluir: ${error.message}`)
      return
    }
    onExcluido(projeto.id)
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={onFechar}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-y-auto rounded-lg bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <LogoClienteThumb
                caminho={projeto.logo_cliente_storage}
                className="h-10 w-10 shrink-0 rounded border border-gray-100 object-contain"
              />
              <h2 className="text-xl font-semibold text-gray-900">{projeto.nome}</h2>
            </div>
            <LogoClienteProjeto projeto={projeto} isEditor={isEditor} onAtualizado={onAtualizado} />
            <div className="flex flex-wrap gap-2">
              <Badge label={corEtapa.label} className={corEtapa.badge} />
              <Badge label={corStatus.label} className={corStatus.badge} />
            </div>
            {projetoVinculado && (
              <button
                onClick={() => onAbrirVinculado?.(projetoVinculado.id)}
                className="flex w-fit items-center gap-2 rounded-md border border-dashed border-blue-300 bg-blue-50 px-2.5 py-1 text-left hover:border-blue-400"
              >
                <IconVinculo className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                <span className="text-xs font-semibold text-blue-700">Vinculado:</span>
                <span className="text-xs font-medium text-gray-800 underline decoration-gray-300 underline-offset-2">
                  {projetoVinculado.nome}
                </span>
              </button>
            )}
            <dl className="mt-1 grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-gray-500">
              <div>
                <dt className="inline">Solicitado em: </dt>
                <dd className="inline font-medium text-gray-700">{formatarData(projeto.solicitado_em)}</dd>
              </div>
              <div>
                <dt className="inline">Diretor: </dt>
                <dd className="inline-flex items-center gap-1.5 align-middle font-medium text-gray-700">
                  <FotoPessoaThumb caminho={fotoDiretor} nome={projeto.diretor ?? undefined} />
                  {projeto.diretor || '—'}
                </dd>
              </div>
              <div>
                <dt className="inline">Gerente: </dt>
                <dd className="inline-flex items-center gap-1.5 align-middle font-medium text-gray-700">
                  <FotoPessoaThumb caminho={fotoGerente} nome={projeto.gerente ?? undefined} />
                  {projeto.gerente || '—'}
                </dd>
              </div>
              <div>
                <dt className="inline">Projetista: </dt>
                <dd className="inline font-medium text-gray-700">{projeto.projetista || '—'}</dd>
              </div>
            </dl>
          </div>

          <button
            onClick={onFechar}
            className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <div className="flex gap-2 border-b border-gray-200 px-5 py-3">
          <button
            onClick={() => emitirRelatorioProjeto(projeto)}
            className="flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <IconRelatorio className="h-4 w-4" />
            Emitir Relatório
          </button>
          {isEditor && (
            <>
              <button
                onClick={() => setEditando(true)}
                className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Editar Projeto
              </button>
              <button
                onClick={handleExcluir}
                disabled={excluindo}
                className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                {excluindo ? 'Excluindo...' : 'Excluir Projeto'}
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-1 border-b border-gray-200 px-5">
          {abas.map((t) => (
            <button
              key={t.id}
              onClick={() => setAba(t.id)}
              className={clsx(
                'border-b-2 px-3 py-2.5 text-sm font-medium',
                aba === t.id
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 p-5">
          {aba === 'fluxo' && <FluxoTrabalhoTab projetoId={projeto.id} isEditor={isEditor} />}
          {aba === 'cronograma' && (
            <CronogramaTab
              projetoId={projeto.id}
              isEditor={isEditor}
              onEntregaAtualizada={(novaEntrega) => onAtualizado({ ...projeto, entrega: novaEntrega })}
            />
          )}
          {aba === 'anotacoes' && <AnotacoesTab projetoId={projeto.id} isEditor={isEditor} />}
          {aba === 'avaliacao' && mostrarAvaliacao && (
            <AvaliacaoProjetistaTab
              projetoId={projeto.id}
              projetista={projeto.projetista as string}
              isEditor={isEditor}
            />
          )}
          {aba === 'reunioes' && <ReunioesTab projetoId={projeto.id} isEditor={isEditor} />}
          {aba === 'anexos' && <AnexosTab projetoId={projeto.id} isEditor={isEditor} />}
          {aba === 'calculos_tr' && <CalculosTRTab projetoId={projeto.id} isEditor={isEditor} />}
          {aba === 'historico' && <HistoricoTab projetoId={projeto.id} />}
        </div>
      </div>

      {editando && (
        <ProjetoFormModal
          projeto={projeto}
          outrosProjetos={outrosProjetos}
          diretoresExistentes={diretoresExistentes}
          gerentesExistentes={gerentesExistentes}
          onFechar={() => setEditando(false)}
          onSalvo={(p) => {
            onAtualizado(p)
            setEditando(false)
          }}
        />
      )}
    </div>
  )
}
