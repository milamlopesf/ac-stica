// Lista de fornecedores conhecidos para a Vistoria Acústica (WhatsApp): o
// usuário digita o nome uma vez e ele fica disponível como sugestão nas
// próximas vistorias (qualquer projeto).

import type { createClient } from '@/lib/supabase/client'

type Supabase = ReturnType<typeof createClient>

export async function buscarFornecedores(supabase: Supabase): Promise<string[]> {
  const { data } = await supabase.from('vistoria_fornecedores').select('nome').order('nome')
  return (data ?? []).map((r) => r.nome)
}

export async function registrarFornecedor(supabase: Supabase, nome: string): Promise<void> {
  const limpo = nome.trim()
  if (!limpo) return
  await supabase.from('vistoria_fornecedores').upsert({ nome: limpo }, { onConflict: 'nome', ignoreDuplicates: true })
}
