'use client'

import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { sanitizarNomeArquivo } from '@/lib/utils/storage'
import { formatarMoeda } from '@/lib/utils/moeda'

const BUCKET = 'reembolsos-obras'

export function ComprovantePdfSlot({
  reembolsoId,
  slot,
  label,
  caminho,
  valor,
  isEditor,
  onChange,
  onChangeValor,
}: {
  reembolsoId: string
  slot: string
  label: string
  caminho: string | null
  valor: number
  isEditor: boolean
  onChange: (novoCaminho: string | null) => void
  onChangeValor: (novoValor: number) => void
}) {
  const supabase = createClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    setErro('')

    if (arquivo.type !== 'application/pdf') {
      setErro('Apenas PDF.')
      if (inputRef.current) inputRef.current.value = ''
      return
    }

    setEnviando(true)
    const novoCaminho = `${reembolsoId}/${slot}-${Date.now()}-${sanitizarNomeArquivo(arquivo.name)}`

    const { error: erroUpload } = await supabase.storage.from(BUCKET).upload(novoCaminho, arquivo)
    if (erroUpload) {
      setEnviando(false)
      setErro(erroUpload.message)
      return
    }

    const anterior = caminho
    onChange(novoCaminho)
    if (anterior) await supabase.storage.from(BUCKET).remove([anterior])

    setEnviando(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function visualizar() {
    if (!caminho) return
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(caminho, 300)
    if (error || !data) {
      alert(`Erro ao abrir o arquivo: ${error?.message ?? ''}`)
      return
    }
    window.open(data.signedUrl, '_blank')
  }

  async function remover() {
    if (!caminho) return
    if (!confirm(`Remover o comprovante "${label}"?`)) return
    const { error } = await supabase.storage.from(BUCKET).remove([caminho])
    if (error) {
      alert(`Erro ao remover: ${error.message}`)
      return
    }
    onChange(null)
  }

  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md border border-gray-200 px-2.5 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">{label}</p>
      {isEditor ? (
        <input
          type="number"
          step="0.01"
          min="0"
          key={`valor-${reembolsoId}-${slot}`}
          defaultValue={valor}
          onBlur={(e) => onChangeValor(Number(e.target.value) || 0)}
          placeholder="Valor (R$)"
          className="w-28 rounded border border-transparent bg-transparent px-1 py-0.5 text-sm text-gray-700 hover:border-gray-300 focus:border-teal-400 focus:bg-white focus:outline-none"
        />
      ) : (
        <p className="text-sm text-gray-700">{formatarMoeda(valor)}</p>
      )}
      {caminho ? (
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={visualizar}
            className="truncate text-sm font-medium text-blue-700 hover:underline"
          >
            📄 Ver comprovante
          </button>
          {isEditor && (
            <button
              onClick={remover}
              className="shrink-0 text-gray-400 hover:text-red-600"
              aria-label={`Remover ${label}`}
            >
              ✕
            </button>
          )}
        </div>
      ) : isEditor ? (
        <label className="inline-flex w-fit cursor-pointer items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-700">
          {enviando ? 'Enviando...' : '+ Enviar PDF'}
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            onChange={handleUpload}
            disabled={enviando}
            className="hidden"
          />
        </label>
      ) : (
        <p className="text-sm text-gray-400">—</p>
      )}
      {erro && <p className="text-xs text-red-600">{erro}</p>}
    </div>
  )
}
