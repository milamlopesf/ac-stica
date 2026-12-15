// Gera a miniatura da planta do andar pra embutir no PDF e no Excel junto
// das fotos: um recorte com zoom em volta do ponto marcado (pra dar pra ler
// o entorno da pendência) e, no canto, um mini-mapa da planta inteira com o
// mesmo ponto, pra não perder a referência de em que parte do andar é.

import type { PontoPlanta } from '@/lib/utils/vistoria'

function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result).split(',')[1] ?? '')
    leitor.onerror = () => reject(leitor.error)
    leitor.readAsDataURL(blob)
  })
}

export type PlantaPreparada = {
  base64: string
  larguraExibicao: number
  alturaExibicao: number
}

const LADO_SAIDA = 700
const LADO_EXIBICAO = 190
const FRACAO_ZOOM = 0.38
const FRACAO_MINIMAPA = 0.3

function desenharPonto(ctx: CanvasRenderingContext2D, x: number, y: number, raio: number) {
  ctx.beginPath()
  ctx.arc(x, y, raio, 0, Math.PI * 2)
  ctx.fillStyle = '#ff0000'
  ctx.fill()
  ctx.lineWidth = Math.max(2, raio * 0.35)
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
}

export async function gerarMiniaturaPlanta(blob: Blob, ponto: PontoPlanta): Promise<PlantaPreparada | null> {
  try {
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
    const { width: w, height: h } = bitmap

    const canvas = document.createElement('canvas')
    canvas.width = LADO_SAIDA
    canvas.height = LADO_SAIDA
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return null
    }

    ctx.fillStyle = '#f3f4f6'
    ctx.fillRect(0, 0, LADO_SAIDA, LADO_SAIDA)

    // Recorte com zoom centrado no ponto marcado.
    const cx = ponto.x * w
    const cy = ponto.y * h
    const ladoCrop = Math.max(20, Math.round(Math.min(w, h) * FRACAO_ZOOM))
    const srcX = Math.min(Math.max(0, cx - ladoCrop / 2), Math.max(0, w - ladoCrop))
    const srcY = Math.min(Math.max(0, cy - ladoCrop / 2), Math.max(0, h - ladoCrop))
    const cropW = Math.min(ladoCrop, w)
    const cropH = Math.min(ladoCrop, h)

    ctx.drawImage(bitmap, srcX, srcY, cropW, cropH, 0, 0, LADO_SAIDA, LADO_SAIDA)
    desenharPonto(
      ctx,
      ((cx - srcX) / cropW) * LADO_SAIDA,
      ((cy - srcY) / cropH) * LADO_SAIDA,
      Math.round(LADO_SAIDA * 0.035)
    )

    // Mini-mapa da planta inteira no canto, só pra situar onde é.
    const ladoMinimapa = Math.round(LADO_SAIDA * FRACAO_MINIMAPA)
    const margem = Math.round(LADO_SAIDA * 0.025)
    const escalaMini = ladoMinimapa / Math.max(w, h)
    const miniW = w * escalaMini
    const miniH = h * escalaMini
    const miniX = LADO_SAIDA - miniW - margem
    const miniY = LADO_SAIDA - miniH - margem

    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 6
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(miniX - 3, miniY - 3, miniW + 6, miniH + 6)
    ctx.restore()
    ctx.drawImage(bitmap, miniX, miniY, miniW, miniH)
    ctx.strokeStyle = '#9ca3af'
    ctx.lineWidth = 1.5
    ctx.strokeRect(miniX, miniY, miniW, miniH)
    desenharPonto(ctx, miniX + ponto.x * miniW, miniY + ponto.y * miniH, Math.round(ladoMinimapa * 0.05))

    bitmap.close()

    const blobFinal = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88))
    if (!blobFinal) return null

    const base64 = await blobParaBase64(blobFinal)

    return {
      base64,
      larguraExibicao: LADO_EXIBICAO,
      alturaExibicao: LADO_EXIBICAO,
    }
  } catch {
    return null
  }
}
