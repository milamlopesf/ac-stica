// Gera a miniatura da planta do andar com um ponto vermelho marcando o
// local exato de uma pendência, pra embutir no PDF e no Excel junto das
// fotos (mesmo padrão de redimensionamento de lib/utils/vistoriaArquivos.ts).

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

const LADO_MAX_ARQUIVO = 900
const LADO_MAX_EXIBICAO = 190

export async function gerarMiniaturaPlanta(blob: Blob, ponto: PontoPlanta): Promise<PlantaPreparada | null> {
  try {
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
    const { width: w, height: h } = bitmap

    const canvas = document.createElement('canvas')
    const escalaArquivo = Math.min(1, LADO_MAX_ARQUIVO / Math.max(w, h))
    canvas.width = Math.max(1, Math.round(w * escalaArquivo))
    canvas.height = Math.max(1, Math.round(h * escalaArquivo))
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return null
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    const raio = Math.max(5, Math.round(Math.max(canvas.width, canvas.height) * 0.02))
    const cx = ponto.x * canvas.width
    const cy = ponto.y * canvas.height
    ctx.beginPath()
    ctx.arc(cx, cy, raio, 0, Math.PI * 2)
    ctx.fillStyle = '#ff0000'
    ctx.fill()
    ctx.lineWidth = Math.max(2, raio * 0.35)
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()

    const blobFinal = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85))
    if (!blobFinal) return null

    const base64 = await blobParaBase64(blobFinal)
    const escalaExibicao = LADO_MAX_EXIBICAO / Math.max(w, h)

    return {
      base64,
      larguraExibicao: Math.max(1, Math.round(w * escalaExibicao)),
      alturaExibicao: Math.max(1, Math.round(h * escalaExibicao)),
    }
  } catch {
    return null
  }
}
