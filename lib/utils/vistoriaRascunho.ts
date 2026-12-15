// Rascunho em andamento da Vistoria Acústica (WhatsApp): salva automaticamente
// o que o usuário já revisou (itens + fotos) pra não perder nada se fechar a
// tela ou precisar ajustar algo depois. Um rascunho por projeto — a tabela
// tem "projeto_id" único, então salvar de novo sempre atualiza o mesmo
// registro (upsert).
import type { createClient } from '@/lib/supabase/client'
import type { ItemVistoria } from '@/lib/utils/vistoria'

type Supabase = ReturnType<typeof createClient>

export type RascunhoCarregado = {
  data: string
  itens: ItemVistoria[]
  fotos: Map<string, Blob>
  plantas: Map<string, Blob>
  atualizadoEm: string
}

function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result))
    leitor.onerror = () => reject(leitor.error)
    leitor.readAsDataURL(blob)
  })
}

async function dataUrlParaBlob(dataUrl: string): Promise<Blob> {
  const resposta = await fetch(dataUrl)
  return resposta.blob()
}

// Só checa se existe rascunho e quando foi salvo (pra mostrar o aviso de
// "continuar ou começar novo?") sem baixar/decodificar as fotos ainda.
export async function verificarRascunho(
  supabase: Supabase,
  projetoId: string
): Promise<{ atualizadoEm: string } | null> {
  const { data } = await supabase
    .from('vistoria_rascunhos')
    .select('updated_at')
    .eq('projeto_id', projetoId)
    .maybeSingle()
  return data ? { atualizadoEm: data.updated_at } : null
}

export async function carregarRascunho(supabase: Supabase, projetoId: string): Promise<RascunhoCarregado | null> {
  const { data, error } = await supabase
    .from('vistoria_rascunhos')
    .select('*')
    .eq('projeto_id', projetoId)
    .maybeSingle()
  if (error || !data) return null

  const fotos = new Map<string, Blob>()
  for (const [nome, dataUrl] of Object.entries(data.fotos ?? {})) {
    try {
      fotos.set(nome, await dataUrlParaBlob(dataUrl))
    } catch {
      // foto corrompida/ilegível — ignora e segue com as demais
    }
  }

  const plantas = new Map<string, Blob>()
  for (const [andar, dataUrl] of Object.entries(data.plantas ?? {})) {
    try {
      plantas.set(andar, await dataUrlParaBlob(dataUrl))
    } catch {
      // planta corrompida/ilegível — ignora e segue com as demais
    }
  }

  return {
    data: data.data ?? '',
    itens: data.itens ?? [],
    fotos,
    plantas,
    atualizadoEm: data.updated_at,
  }
}

export async function salvarRascunho(
  supabase: Supabase,
  projetoId: string,
  params: { data: string; itens: ItemVistoria[]; fotos: Map<string, Blob>; plantas: Map<string, Blob> }
): Promise<void> {
  const fotosBase64: Record<string, string> = {}
  for (const [nome, blob] of params.fotos) {
    fotosBase64[nome] = await blobParaDataUrl(blob)
  }

  const plantasBase64: Record<string, string> = {}
  for (const [andar, blob] of params.plantas) {
    plantasBase64[andar] = await blobParaDataUrl(blob)
  }

  const { error } = await supabase.from('vistoria_rascunhos').upsert(
    {
      projeto_id: projetoId,
      data: params.data,
      itens: params.itens,
      fotos: fotosBase64,
      plantas: plantasBase64,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'projeto_id' }
  )
  if (error) throw new Error(`Erro ao salvar rascunho: ${error.message}`)
}

export async function excluirRascunho(supabase: Supabase, projetoId: string): Promise<void> {
  await supabase.from('vistoria_rascunhos').delete().eq('projeto_id', projetoId)
}
