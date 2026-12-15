// Converte a primeira página de um PDF (planta do andar exportada em PDF)
// numa imagem, pra poder tratar igual às plantas enviadas como foto (marcar
// ponto, gerar miniatura). O worker do pdf.js fica em public/pdfjs porque
// aponta-lo direto pro pacote em node_modules exige configuração extra de
// bundler que o Turbopack ainda não resolve bem com "new URL(...)".

const ESCALA_RENDER = 2

export async function renderizarPrimeiraPaginaPdf(blob: Blob): Promise<Blob | null> {
  try {
    const pdfjsLib = await import('pdfjs-dist')
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs'

    const dados = await blob.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data: dados }).promise
    const pagina = await pdf.getPage(1)
    const viewport = pagina.getViewport({ scale: ESCALA_RENDER })

    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)

    await pagina.render({ canvas, viewport }).promise

    return await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9))
  } catch {
    return null
  }
}
