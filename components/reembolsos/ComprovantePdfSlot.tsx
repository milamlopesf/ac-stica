'use client'

import { useRef, useState } from 'react'
import clsx from 'clsx'
import { createClient } from '@/lib/supabase/client'
import { sanitizarNomeArquivo } from '@/lib/utils/storage'

const BUCKET = 'reembolsos-obras'

function IconPapel(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 3v5h5M9 13h6M9 17h6" strokeLinecap="round" />
    </svg>
  )
}

// Célula compacta: valor do comprovante + um único ícone de papel que serve
// tanto pra ver o PDF já enviado quanto pra enviar um novo (clique abre o
// arquivo se já existe, ou o seletor de arquivo se ainda não existe).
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

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return

    if (arquivo.type !== 'application/pdf') {
      alert('Apenas PDF.')
      if (inputRef.current) inputRef.current.value = ''
      return
    }

    setEnviando(true)
    const novoCaminho = `${reembolsoId}/${slot}-${Date.now()}-${sanitizarNomeArquivo(arquivo.name)}`

    const { error: erroUpload } = await supabase.storage.from(BUCKET).upload(novoCaminho, arquivo)
    if (erroUpload) {
      setEnviando(false)
      alert(`Erro ao enviar o comprovante: ${erroUpload.message}`)
      return
    }

    const anterior = caminho
    onChange(novoCaminho)
    if (anterior) await supabase.storage.from(BUCKET).remove([anterior])

    setEnviando(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function handleClick() {
    if (!caminho) {
      inputRef.current?.click()
      return
    }
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(caminho, 300)
    if (error || !data) {
      alert(`Erro ao abrir o arquivo: ${error?.message ?? ''}`)
      return
    }
    window.open(data.signedUrl, '_blank')
  }

  async function remover(e: React.MouseEvent) {
    e.stopPropagation()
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
    <span className="flex min-w-0 items-center gap-1">
      {isEditor ? (
        <input
          type="number"
          step="0.01"
          min="0"
          key={`valor-${reembolsoId}-${slot}`}
          defaultValue={valor}
          onBlur={(e) => onChangeValor(Number(e.target.value) || 0)}
          className="w-14 min-w-0 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-gray-700 hover:border-gray-300 focus:border-teal-400 focus:bg-white focus:outline-none"
        />
      ) : (
        <span className="w-14 truncate text-xs text-gray-700">{valor ? valor.toLocaleString('pt-BR') : '—'}</span>
      )}

      <span className="group relative inline-flex shrink-0 items-center">
        <button
          onClick={handleClick}
          disabled={enviando || (!isEditor && !caminho)}
          title={caminho ? `Ver comprovante — ${label}` : isEditor ? `Enviar comprovante — ${label}` : label}
          className={clsx(
            'rounded p-0.5',
            caminho ? 'text-teal-600 hover:bg-teal-50' : 'text-gray-300',
            isEditor && !caminho && 'hover:bg-gray-100 hover:text-gray-500'
          )}
        >
          <IconPapel className="h-4 w-4" />
        </button>
        {caminho && isEditor && (
          <button
            onClick={remover}
            aria-label={`Remover ${label}`}
            className="absolute -top-1 -right-1 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[9px] leading-none text-gray-400 ring-1 ring-gray-200 group-hover:flex hover:text-red-600"
          >
            ✕
          </button>
        )}
      </span>

      {isEditor && (
        <input ref={inputRef} type="file" accept="application/pdf" onChange={handleUpload} className="hidden" />
      )}
    </span>
  )
}
