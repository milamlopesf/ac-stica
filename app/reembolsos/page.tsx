import { createClient } from '@/lib/supabase/server'
import { requireEditor } from '@/lib/supabase/require-editor'
import { ReembolsosClient } from '@/components/reembolsos/ReembolsosClient'
import type { ReembolsoObra } from '@/lib/types/database'

export default async function ReembolsosPage() {
  const session = await requireEditor()
  const supabase = await createClient()

  const [{ data: reembolsos, error: erroReembolsos }, { data: projetos, error: erroProjetos }] = await Promise.all([
    supabase
      .from('reembolsos_obra')
      .select('*')
      .order('data', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('projetos').select('id, nome').order('nome', { ascending: true }),
  ])

  if (erroReembolsos || erroProjetos) {
    return (
      <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
        Erro ao carregar: {erroReembolsos?.message ?? erroProjetos?.message}
      </div>
    )
  }

  return (
    <ReembolsosClient
      reembolsosIniciais={(reembolsos as ReembolsoObra[]) ?? []}
      projetos={projetos ?? []}
      isEditor={session.isEditor}
    />
  )
}
