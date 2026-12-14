'use client'

import { useEffect, useRef, useState } from 'react'
import clsx from 'clsx'

type Ferramenta = 'retangulo' | 'seta'
type Forma = { tipo: Ferramenta; x1: number; y1: number; x2: number; y2: number }

const COR = '#ff0000'
const LADO_MAX_EDICAO = 900

function desenharForma(ctx: CanvasRenderingContext2D, forma: Forma, espessura: number) {
  ctx.strokeStyle = COR
  ctx.fillStyle = COR
  ctx.lineWidth = espessura
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  if (forma.tipo === 'retangulo') {
    ctx.strokeRect(forma.x1, forma.y1, forma.x2 - forma.x1, forma.y2 - forma.y1)
    return
  }

  const angulo = Math.atan2(forma.y2 - forma.y1, forma.x2 - forma.x1)
  ctx.beginPath()
  ctx.moveTo(forma.x1, forma.y1)
  ctx.lineTo(forma.x2, forma.y2)
  ctx.stroke()

  const tamanhoPonta = Math.max(10, espessura * 3.2)
  ctx.beginPath()
  ctx.moveTo(forma.x2, forma.y2)
  ctx.lineTo(
    forma.x2 - tamanhoPonta * Math.cos(angulo - Math.PI / 7),
    forma.y2 - tamanhoPonta * Math.sin(angulo - Math.PI / 7)
  )
  ctx.lineTo(
    forma.x2 - tamanhoPonta * Math.cos(angulo + Math.PI / 7),
    forma.y2 - tamanhoPonta * Math.sin(angulo + Math.PI / 7)
  )
  ctx.closePath()
  ctx.fill()
}

export function EditorFotoVistoria({
  blob,
  onSalvar,
  onFechar,
}: {
  blob: Blob
  onSalvar: (novoBlob: Blob) => void
  onFechar: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bitmapRef = useRef<ImageBitmap | null>(null)
  const [ferramenta, setFerramenta] = useState<Ferramenta>('retangulo')
  const [formas, setFormas] = useState<Forma[]>([])
  const [desenhando, setDesenhando] = useState<Forma | null>(null)
  const [pronto, setPronto] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let ativo = true
    createImageBitmap(blob, { imageOrientation: 'from-image' }).then((bitmap) => {
      if (!ativo) {
        bitmap.close()
        return
      }
      bitmapRef.current = bitmap
      const canvas = canvasRef.current
      if (!canvas) return
      const escala = Math.min(1, LADO_MAX_EDICAO / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * escala))
      canvas.height = Math.max(1, Math.round(bitmap.height * escala))
      setPronto(true)
    })
    return () => {
      ativo = false
      bitmapRef.current?.close()
      bitmapRef.current = null
    }
  }, [blob])

  useEffect(() => {
    const canvas = canvasRef.current
    const bitmap = bitmapRef.current
    if (!canvas || !bitmap || !pronto) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const espessura = Math.max(2, Math.round(Math.max(canvas.width, canvas.height) * 0.006))
    for (const forma of formas) desenharForma(ctx, forma, espessura)
    if (desenhando) desenharForma(ctx, desenhando, espessura)
  }, [formas, desenhando, pronto])

  function coordenadas(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const { x, y } = coordenadas(e)
    setDesenhando({ tipo: ferramenta, x1: x, y1: y, x2: x, y2: y })
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhando) return
    const { x, y } = coordenadas(e)
    setDesenhando((prev) => prev && { ...prev, x2: x, y2: y })
  }

  function handlePointerUp() {
    if (!desenhando) return
    const tamanho = Math.hypot(desenhando.x2 - desenhando.x1, desenhando.y2 - desenhando.y1)
    if (tamanho > 4) setFormas((prev) => [...prev, desenhando])
    setDesenhando(null)
  }

  function desfazer() {
    setFormas((prev) => prev.slice(0, -1))
  }

  function limpar() {
    setFormas([])
  }

  function salvar() {
    const canvas = canvasRef.current
    if (!canvas) return
    setSalvando(true)
    canvas.toBlob(
      (novoBlob) => {
        setSalvando(false)
        if (novoBlob) onSalvar(novoBlob)
      },
      'image/jpeg',
      0.92
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onFechar}>
      <div
        className="flex max-h-[92vh] max-w-4xl flex-col gap-3 rounded-lg bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm font-semibold text-gray-900">Editar foto</p>
          <button
            type="button"
            onClick={() => setFerramenta('retangulo')}
            className={clsx(
              'rounded-md border px-3 py-1.5 text-sm font-medium',
              ferramenta === 'retangulo'
                ? 'border-red-600 bg-red-50 text-red-700'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            )}
          >
            ▭ Retângulo
          </button>
          <button
            type="button"
            onClick={() => setFerramenta('seta')}
            className={clsx(
              'rounded-md border px-3 py-1.5 text-sm font-medium',
              ferramenta === 'seta'
                ? 'border-red-600 bg-red-50 text-red-700'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            )}
          >
            ↗ Seta
          </button>
          <button
            type="button"
            onClick={desfazer}
            disabled={!formas.length}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Desfazer
          </button>
          <button
            type="button"
            onClick={limpar}
            disabled={!formas.length}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Limpar
          </button>
        </div>
        <p className="text-xs text-gray-500">Clique e arraste sobre a foto para desenhar — do tamanho que quiser.</p>
        <div className="overflow-auto rounded-md border border-gray-200 bg-gray-50">
          {!pronto && <p className="p-10 text-center text-sm text-gray-500">Carregando foto...</p>}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={clsx('h-auto max-h-[65vh] max-w-full touch-none cursor-crosshair', !pronto && 'hidden')}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onFechar}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={salvar}
            disabled={!pronto || salvando}
            className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {salvando ? 'Salvando...' : 'Salvar edição'}
          </button>
        </div>
      </div>
    </div>
  )
}
