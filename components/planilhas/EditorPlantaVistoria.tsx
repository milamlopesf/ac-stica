'use client'

import { useEffect, useState } from 'react'
import type { PontoPlanta } from '@/lib/utils/vistoria'

export function EditorPlantaVistoria({
  blob,
  pontoInicial,
  onSalvar,
  onRemover,
  onFechar,
}: {
  blob: Blob
  pontoInicial: PontoPlanta | null
  onSalvar: (ponto: PontoPlanta) => void
  onRemover: () => void
  onFechar: () => void
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [ponto, setPonto] = useState<PontoPlanta | null>(pontoInicial)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  function handleClick(e: React.MouseEvent<HTMLImageElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    setPonto({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onFechar}>
      <div
        className="flex max-h-[92vh] max-w-3xl flex-col gap-3 rounded-lg bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-semibold text-gray-900">Clique na planta para marcar o local exato da pendência</p>
        <div className="overflow-auto rounded-md border border-gray-200 bg-gray-50">
          <div className="relative inline-block">
            {url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={url}
                alt="Planta do andar"
                onClick={handleClick}
                className="block max-h-[70vh] w-auto max-w-full cursor-crosshair select-none"
              />
            )}
            {ponto && (
              <span
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-600 shadow"
                style={{ left: `${ponto.x * 100}%`, top: `${ponto.y * 100}%` }}
              />
            )}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          {pontoInicial && (
            <button
              type="button"
              onClick={() => {
                onRemover()
                onFechar()
              }}
              className="mr-auto rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50"
            >
              Remover marcação
            </button>
          )}
          <button
            type="button"
            onClick={onFechar}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              if (ponto) {
                onSalvar(ponto)
                onFechar()
              }
            }}
            disabled={!ponto}
            className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
          >
            Salvar local
          </button>
        </div>
      </div>
    </div>
  )
}
