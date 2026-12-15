'use client'

import { useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import type { PontoPlanta } from '@/lib/utils/vistoria'

const NIVEIS_ZOOM = [1, 1.5, 2, 3, 4]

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
  const [zoom, setZoom] = useState(1)
  const [baseWidth, setBaseWidth] = useState<number | null>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    setZoom(1)
    setBaseWidth(null)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  function handleClick(e: React.MouseEvent<HTMLImageElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    setPonto({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    })
  }

  function handleLoad() {
    const rect = imgRef.current?.getBoundingClientRect()
    if (rect) setBaseWidth(rect.width)
  }

  function alterarZoom(delta: number) {
    setZoom((atual) => {
      const indice = NIVEIS_ZOOM.indexOf(atual)
      const novoIndice = Math.min(NIVEIS_ZOOM.length - 1, Math.max(0, indice + delta))
      return NIVEIS_ZOOM[novoIndice]
    })
  }

  const indiceZoom = NIVEIS_ZOOM.indexOf(zoom)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onFechar}>
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col gap-3 rounded-lg bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm font-semibold text-gray-900">
            Clique na planta para marcar o local exato da pendência
          </p>
          <button
            type="button"
            onClick={() => alterarZoom(-1)}
            disabled={indiceZoom === 0}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Diminuir zoom"
            title="Diminuir zoom"
          >
            −
          </button>
          <span className="w-12 text-center text-xs text-gray-500">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => alterarZoom(1)}
            disabled={indiceZoom === NIVEIS_ZOOM.length - 1}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Aumentar zoom"
            title="Aumentar zoom"
          >
            +
          </button>
        </div>
        <div className="relative h-[70vh] w-full overflow-auto rounded-md border border-gray-200 bg-gray-50">
          <div className="relative inline-block">
            {url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={imgRef}
                src={url}
                alt="Planta do andar"
                onClick={handleClick}
                onLoad={handleLoad}
                className={clsx(
                  'block cursor-crosshair select-none',
                  zoom === 1 && 'h-auto max-h-[70vh] w-auto max-w-full'
                )}
                style={
                  zoom !== 1 && baseWidth
                    ? { width: baseWidth * zoom, height: 'auto', maxWidth: 'none', maxHeight: 'none' }
                    : undefined
                }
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
        <p className="text-xs text-gray-500">Use o zoom pra marcar com mais precisão — a planta rola na tela.</p>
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
