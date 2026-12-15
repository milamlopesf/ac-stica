'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import clsx from 'clsx'
import { createClient } from '@/lib/supabase/client'
import type { Projeto } from '@/lib/types/database'
import type { ItemVistoria, PontoPlanta, TipoItemVistoria } from '@/lib/utils/vistoria'
import { ordenarItensVistoria, parseWhatsAppVistoria } from '@/lib/utils/vistoria'
import { extrairArquivosVistoria } from '@/lib/utils/vistoriaArquivos'
import { gerarExcelVistoria } from '@/lib/utils/vistoriaExcel'
import { emitirRelatorioVistoria, gerarPdfVistoriaBlob } from '@/lib/utils/relatorio'
import { sanitizarNomeArquivo } from '@/lib/utils/storage'
import { carregarRascunho, excluirRascunho, salvarRascunho, verificarRascunho } from '@/lib/utils/vistoriaRascunho'
import { renderizarPrimeiraPaginaPdf } from '@/lib/utils/vistoriaPdfPlanta'
import { buscarFornecedores, registrarFornecedor } from '@/lib/utils/vistoriaFornecedores'
import { corrigirDescricoesVistoria } from '@/lib/utils/corretorPortugues'
import { ProjetoPickerTR } from './ProjetoPickerTR'
import { EditorFotoVistoria } from './EditorFotoVistoria'
import { EditorPlantaVistoria } from './EditorPlantaVistoria'

const TIPOS: TipoItemVistoria[] = ['DIVISÓRIAS', 'DRYWALL', 'INSTALAÇÃO']
const BUCKET_ANEXOS = 'anexos-projetos'

type Resultado = { itens: ItemVistoria[]; data: string; fotos: Map<string, Blob>; plantas: Map<string, Blob> }

function nomeArquivoVistoria(nomeProjeto: string, data: string, ext: string) {
  const dataArquivo = /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(data)
    ? data.split('/').reverse().join('-')
    : new Date().toISOString().slice(0, 10)
  return `Vistoria_Acustica_${sanitizarNomeArquivo(nomeProjeto)}_${dataArquivo}.${ext}`
}

function baixarArquivo(blob: Blob, nomeArquivo: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeArquivo
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function FotoMiniatura({ blob, onRemover, onEditar }: { blob: Blob; onRemover: () => void; onEditar: () => void }) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  return (
    <div className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-md border border-gray-200 bg-gray-100">
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      <button
        type="button"
        onClick={onEditar}
        className="absolute bottom-0 left-0 flex h-5 w-5 items-center justify-center rounded-tr-md bg-black/70 text-xs text-white hover:bg-teal-600"
        aria-label="Editar foto"
        title="Editar foto (retângulo/seta)"
      >
        ✏️
      </button>
      <button
        type="button"
        onClick={onRemover}
        className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-bl-md bg-black/70 text-xs text-white hover:bg-red-600"
        aria-label="Remover foto"
        title="Remover foto"
      >
        ✕
      </button>
    </div>
  )
}

function FotoAdicionar({ onSelecionar }: { onSelecionar: (arquivos: File[]) => void }) {
  return (
    <label
      className="flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-gray-300 text-xl text-gray-400 hover:border-teal-300 hover:text-teal-600"
      title="Adicionar foto"
    >
      +
      <input
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          const arquivos = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (arquivos.length) onSelecionar(arquivos)
        }}
        className="hidden"
      />
    </label>
  )
}

function PlantaAndarUpload({
  andar,
  blob,
  convertendo,
  onSelecionar,
}: {
  andar: string
  blob: Blob | undefined
  convertendo: boolean
  onSelecionar: (arquivo: File) => void
}) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  return (
    <div className="flex items-center gap-2 rounded-md border border-gray-200 p-2">
      {url ? (
        <img src={url} alt="" className="h-12 w-12 shrink-0 rounded object-cover" />
      ) : (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border-2 border-dashed border-gray-300 text-gray-300">
          🗺️
        </div>
      )}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs font-semibold text-gray-700">{andar || 'Sem andar'}</span>
        {convertendo ? (
          <span className="text-xs text-gray-400">Processando PDF...</span>
        ) : (
          <label className="cursor-pointer text-xs text-teal-700 hover:underline">
            {blob ? 'Trocar planta' : 'Enviar planta'}
            <input
              type="file"
              accept="image/*,application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const arquivo = e.target.files?.[0]
                e.target.value = ''
                if (arquivo) onSelecionar(arquivo)
              }}
            />
          </label>
        )}
      </div>
    </div>
  )
}

export function VistoriaWhatsAppClient({ projetosIniciais }: { projetosIniciais: Projeto[] }) {
  const supabase = createClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [projetos, setProjetos] = useState<Projeto[]>(projetosIniciais)
  const [projetoId, setProjetoId] = useState('')
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [gerandoExcel, setGerandoExcel] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [andarUnico, setAndarUnico] = useState('')
  const [rascunhoDisponivel, setRascunhoDisponivel] = useState<{ atualizadoEm: string } | null>(null)
  const [carregandoRascunho, setCarregandoRascunho] = useState(false)
  const [statusRascunho, setStatusRascunho] = useState<'salvando' | 'salvo' | 'erro' | null>(null)
  const rascunhoTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [fornecedores, setFornecedores] = useState<string[]>([])
  const [editandoFoto, setEditandoFoto] = useState<{ itemId: string; nomeFoto: string } | null>(null)
  const [editandoPlantaItemId, setEditandoPlantaItemId] = useState<string | null>(null)
  const [convertendoPlanta, setConvertendoPlanta] = useState<string | null>(null)

  const projetoSelecionado = projetos.find((p) => p.id === projetoId) ?? null

  useEffect(() => {
    buscarFornecedores(supabase).then(setFornecedores)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function atualizarFornecedor(id: string, nome: string) {
    atualizarItem(id, { fornecedor: nome })
    const limpo = nome.trim()
    if (limpo && !fornecedores.includes(limpo)) {
      setFornecedores((prev) => [...prev, limpo].sort((a, b) => a.localeCompare(b)))
      registrarFornecedor(supabase, limpo)
    }
  }

  // Ao escolher o projeto (antes de subir a conversa), checa se já existe
  // um rascunho salvo pra oferecer continuar em vez de começar do zero.
  useEffect(() => {
    if (!projetoId || resultado) {
      setRascunhoDisponivel(null)
      return
    }
    let ativo = true
    verificarRascunho(supabase, projetoId).then((r) => {
      if (ativo) setRascunhoDisponivel(r)
    })
    return () => {
      ativo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projetoId, resultado])

  // Salva o rascunho automaticamente (com um pequeno atraso) sempre que algo
  // muda na revisão, pra não perder o trabalho se a tela fechar.
  useEffect(() => {
    if (!resultado || !projetoId) return
    if (rascunhoTimeout.current) clearTimeout(rascunhoTimeout.current)
    rascunhoTimeout.current = setTimeout(() => {
      setStatusRascunho('salvando')
      salvarRascunho(supabase, projetoId, resultado)
        .then(() => setStatusRascunho('salvo'))
        .catch((err) => {
          console.error(err)
          setStatusRascunho('erro')
        })
    }, 1500)
    return () => {
      if (rascunhoTimeout.current) clearTimeout(rascunhoTimeout.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultado, projetoId])

  async function continuarRascunho() {
    if (!projetoId) return
    setCarregandoRascunho(true)
    const rascunho = await carregarRascunho(supabase, projetoId)
    setCarregandoRascunho(false)
    if (!rascunho) {
      setRascunhoDisponivel(null)
      return
    }
    setResultado({ itens: rascunho.itens, data: rascunho.data, fotos: rascunho.fotos, plantas: rascunho.plantas })
    setRascunhoDisponivel(null)
    setSalvo(false)
  }

  async function descartarRascunho() {
    if (!projetoId) return
    setRascunhoDisponivel(null)
    await excluirRascunho(supabase, projetoId)
  }

  async function handleArquivos(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(e.target.files ?? [])
    if (!arquivos.length) return
    setErro('')
    setProcessando(true)
    try {
      const { texto, fotos } = await extrairArquivosVistoria(arquivos)
      const parse = parseWhatsAppVistoria(texto, new Set(fotos.keys()))
      if (!parse.itens.length) {
        setErro(
          'Não encontrei nenhuma ocorrência nessa conversa. Confira se o arquivo é o export correto do WhatsApp (zip com o .txt da conversa e as fotos).'
        )
      } else {
        const descricoesCorrigidas = corrigirDescricoesVistoria(parse.itens.map((it) => it.descricao))
        const itensCorrigidos = parse.itens.map((it, i) => ({ ...it, descricao: descricoesCorrigidas[i] ?? it.descricao }))
        setResultado({ itens: itensCorrigidos, data: parse.data, fotos, plantas: new Map() })
        setSalvo(false)
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao ler os arquivos.')
    }
    setProcessando(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  function atualizarItem(id: string, patch: Partial<ItemVistoria>) {
    setResultado((prev) => prev && { ...prev, itens: prev.itens.map((it) => (it.id === id ? { ...it, ...patch } : it)) })
    setSalvo(false)
  }

  // Usado no "onBlur" do andar/ambiente: só reordena a lista depois que o
  // usuário termina de editar, pra não "pular" o card enquanto ele digita.
  function atualizarEReordenar(id: string, patch: Partial<ItemVistoria>) {
    setResultado(
      (prev) =>
        prev && {
          ...prev,
          itens: ordenarItensVistoria(prev.itens.map((it) => (it.id === id ? { ...it, ...patch } : it))),
        }
    )
    setSalvo(false)
  }

  function removerFoto(itemId: string, nomeFoto: string) {
    setResultado(
      (prev) =>
        prev && {
          ...prev,
          itens: prev.itens.map((it) =>
            it.id === itemId ? { ...it, fotos: it.fotos.filter((f) => f !== nomeFoto) } : it
          ),
        }
    )
    setSalvo(false)
  }

  function adicionarFotos(itemId: string, arquivos: File[]) {
    setResultado((prev) => {
      if (!prev) return prev
      const novasFotos = new Map(prev.fotos)
      const nomes: string[] = []
      arquivos.forEach((arquivo, i) => {
        const nome = `manual-${Date.now()}-${i}-${sanitizarNomeArquivo(arquivo.name)}`
        novasFotos.set(nome, arquivo)
        nomes.push(nome)
      })
      return {
        ...prev,
        fotos: novasFotos,
        itens: prev.itens.map((it) => (it.id === itemId ? { ...it, fotos: [...it.fotos, ...nomes] } : it)),
      }
    })
    setSalvo(false)
  }

  function salvarFotoEditada(itemId: string, nomeFoto: string, novoBlob: Blob) {
    setResultado((prev) => {
      if (!prev) return prev
      const novasFotos = new Map(prev.fotos)
      novasFotos.set(nomeFoto, novoBlob)
      return { ...prev, fotos: novasFotos }
    })
    setSalvo(false)
  }

  async function enviarPlanta(andar: string, arquivo: File) {
    let plantaBlob: Blob = arquivo
    if (arquivo.type === 'application/pdf' || arquivo.name.toLowerCase().endsWith('.pdf')) {
      setConvertendoPlanta(andar)
      const convertida = await renderizarPrimeiraPaginaPdf(arquivo)
      setConvertendoPlanta(null)
      if (!convertida) {
        setErro(`Não consegui ler o PDF da planta do ${andar || 'andar'}. Tente enviar como imagem (jpg/png).`)
        return
      }
      plantaBlob = convertida
    }

    setResultado((prev) => {
      if (!prev) return prev
      const novasPlantas = new Map(prev.plantas)
      novasPlantas.set(andar, plantaBlob)
      return { ...prev, plantas: novasPlantas }
    })
    setSalvo(false)
  }

  function salvarPontoPlanta(itemId: string, ponto: PontoPlanta) {
    atualizarItem(itemId, { pontoPlanta: ponto })
  }

  function removerPontoPlanta(itemId: string) {
    atualizarItem(itemId, { pontoPlanta: null })
  }

  function removerItem(id: string) {
    setResultado((prev) => prev && { ...prev, itens: prev.itens.filter((it) => it.id !== id) })
    setSalvo(false)
  }

  function atualizarData(novaData: string) {
    setResultado((prev) => prev && { ...prev, data: novaData })
    setSalvo(false)
  }

  function aplicarAndarUnico() {
    const valor = andarUnico.trim()
    if (!valor) return
    setResultado(
      (prev) => prev && { ...prev, itens: ordenarItensVistoria(prev.itens.map((it) => ({ ...it, andar: valor }))) }
    )
    setSalvo(false)
  }

  function recomecar() {
    if (projetoId) excluirRascunho(supabase, projetoId)
    setResultado(null)
    setErro('')
    setSalvo(false)
    setAndarUnico('')
    setStatusRascunho(null)
  }

  async function baixarExcel() {
    if (!resultado) return
    setGerandoExcel(true)
    const blob = await gerarExcelVistoria({
      itens: resultado.itens,
      data: resultado.data,
      fotosPorNome: resultado.fotos,
      plantasPorAndar: resultado.plantas,
    })
    setGerandoExcel(false)
    baixarArquivo(blob, nomeArquivoVistoria(projetoSelecionado?.nome ?? 'vistoria', resultado.data, 'xlsx'))
  }

  function baixarPdf() {
    if (!resultado) return
    emitirRelatorioVistoria({
      nomeProjeto: projetoSelecionado?.nome ?? 'Vistoria',
      data: resultado.data,
      itens: resultado.itens,
      fotosPorNome: resultado.fotos,
      plantasPorAndar: resultado.plantas,
      logoClienteStorage: projetoSelecionado?.logo_cliente_storage ?? null,
    })
  }

  async function enviarAnexo(nomeArquivo: string, blob: Blob) {
    if (!projetoId) return
    const caminho = `${projetoId}/${Date.now()}-${sanitizarNomeArquivo(nomeArquivo)}`
    const { error: erroUpload } = await supabase.storage.from(BUCKET_ANEXOS).upload(caminho, blob)
    if (erroUpload) throw new Error(`Erro ao enviar ${nomeArquivo}: ${erroUpload.message}`)
    const { error: erroInsert } = await supabase.from('anexos').insert({
      projeto_id: projetoId,
      nome_arquivo: nomeArquivo,
      caminho_storage: caminho,
      tamanho_bytes: blob.size,
    })
    if (erroInsert) throw new Error(`Erro ao registrar ${nomeArquivo}: ${erroInsert.message}`)
  }

  async function salvarNoProjeto() {
    // já salvo (ou salvando) — não deixa registrar o mesmo arquivo de novo
    if (!resultado || !projetoId || salvando || salvo) return
    setSalvando(true)
    setErro('')

    try {
      const blobExcel = await gerarExcelVistoria({
        itens: resultado.itens,
        data: resultado.data,
        fotosPorNome: resultado.fotos,
        plantasPorAndar: resultado.plantas,
      })
      await enviarAnexo(nomeArquivoVistoria(projetoSelecionado?.nome ?? 'vistoria', resultado.data, 'xlsx'), blobExcel)

      const blobPdf = await gerarPdfVistoriaBlob({
        nomeProjeto: projetoSelecionado?.nome ?? 'Vistoria',
        data: resultado.data,
        itens: resultado.itens,
        fotosPorNome: resultado.fotos,
        plantasPorAndar: resultado.plantas,
        logoClienteStorage: projetoSelecionado?.logo_cliente_storage ?? null,
      })
      await enviarAnexo(nomeArquivoVistoria(projetoSelecionado?.nome ?? 'vistoria', resultado.data, 'pdf'), blobPdf)

      await excluirRascunho(supabase, projetoId)
      setStatusRascunho(null)
      setSalvo(true)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao salvar no projeto.')
    } finally {
      setSalvando(false)
    }
  }

  const totalAlertas = resultado?.itens.reduce((soma, it) => soma + it.alertas.length, 0) ?? 0
  const andaresDistintos = Array.from(new Set((resultado?.itens ?? []).map((it) => it.andar).filter(Boolean))).sort(
    (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })
  )
  const itemEditandoPlanta = resultado?.itens.find((it) => it.id === editandoPlantaItemId) ?? null
  const blobFotoEditando = editandoFoto ? (resultado?.fotos.get(editandoFoto.nomeFoto) ?? null) : null
  const blobPlantaEditando = itemEditandoPlanta ? (resultado?.plantas.get(itemEditandoPlanta.andar) ?? null) : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/planilhas" className="text-sm text-blue-600 hover:underline">
          ← Voltar para Planilhas de Cálculo
        </Link>
        <h1 className="text-2xl font-semibold text-gray-900">Vistoria Acústica (WhatsApp)</h1>
        <p className="text-sm text-gray-500">
          Suba o export da conversa do WhatsApp da vistoria e gere a planilha de pendências no padrão AW, pronta
          para revisar antes de baixar.
        </p>
      </div>

      {erro && (
        <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</div>
      )}

      {rascunhoDisponivel && !resultado && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="text-sm text-amber-800">
            Você tem uma vistoria em andamento desse projeto, salva automaticamente em{' '}
            {new Date(rascunhoDisponivel.atualizadoEm).toLocaleString('pt-BR')}.
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              onClick={descartarRascunho}
              className="rounded-md border border-amber-300 px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-100"
            >
              Começar nova
            </button>
            <button
              onClick={continuarRascunho}
              disabled={carregandoRascunho}
              className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {carregandoRascunho ? 'Carregando...' : 'Continuar rascunho'}
            </button>
          </div>
        </div>
      )}

      {!resultado ? (
        <div className="max-w-2xl overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-start gap-4 p-6 sm:p-7">
            <span
              className={clsx(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                projetoId ? 'bg-teal-700 text-white' : 'bg-teal-50 text-teal-700'
              )}
            >
              1
            </span>
            <div className="min-w-0 flex-1">
              <p className="mb-2 text-sm font-semibold text-gray-900">Projeto vinculado</p>
              <p className="mb-3 text-sm text-gray-500">
                A planilha gerada fica salva como anexo deste projeto.
              </p>
              <ProjetoPickerTR
                projetos={projetos}
                projetoId={projetoId}
                onChange={setProjetoId}
                onProjetoCriado={(novo) => setProjetos((prev) => [...prev, novo])}
                mostrarRotulo={false}
              />
            </div>
          </div>

          <div className="border-t border-gray-100 p-6 sm:p-7">
            <div className="flex items-start gap-4">
              <span
                className={clsx(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                  projetoId ? 'bg-teal-50 text-teal-700' : 'bg-gray-100 text-gray-400'
                )}
              >
                2
              </span>
              <div className="min-w-0 flex-1">
                <p className={clsx('mb-3 text-sm font-semibold', projetoId ? 'text-gray-900' : 'text-gray-400')}>
                  Conversa do WhatsApp
                </p>

                <label
                  className={clsx(
                    'flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors',
                    projetoId
                      ? 'cursor-pointer border-teal-200 bg-teal-50/40 hover:border-teal-300 hover:bg-teal-50'
                      : 'cursor-not-allowed border-gray-200 bg-gray-50'
                  )}
                >
                  <span className={clsx('text-2xl', !projetoId && 'opacity-40')}>📎</span>
                  {processando ? (
                    <span className="text-sm font-medium text-gray-600">Lendo a conversa e corrigindo os textos...</span>
                  ) : (
                    <>
                      <span className={clsx('text-sm font-medium', projetoId ? 'text-teal-800' : 'text-gray-400')}>
                        Clique para selecionar o .zip exportado do WhatsApp
                      </span>
                      <span className="text-xs text-gray-400">
                        (ou selecione o .txt da conversa junto com as fotos)
                      </span>
                    </>
                  )}
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".zip,.txt,image/*"
                    multiple
                    disabled={!projetoId || processando}
                    onChange={handleArquivos}
                    className="hidden"
                  />
                </label>
                {!projetoId && (
                  <p className="mt-2 text-xs text-amber-600">Escolha o projeto antes de subir a conversa.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <p className="text-xs text-gray-500">Projeto</p>
                <p className="text-sm font-medium text-gray-900">{projetoSelecionado?.nome ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Data da vistoria</p>
                <input
                  value={resultado.data}
                  onChange={(e) => atualizarData(e.target.value)}
                  placeholder="dd/mm/aaaa"
                  className="w-28 rounded-md border border-gray-300 px-2 py-1 text-sm"
                />
              </div>
              <div>
                <p className="text-xs text-gray-500">Ocorrências</p>
                <p className="text-sm font-medium text-gray-900">{resultado.itens.length}</p>
              </div>
              {totalAlertas > 0 && (
                <div>
                  <p className="text-xs text-gray-500">Pontos de atenção</p>
                  <p className="text-sm font-medium text-amber-600">{totalAlertas}</p>
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {statusRascunho && (
                <span className={clsx('text-xs', statusRascunho === 'erro' ? 'text-red-600' : 'text-gray-400')}>
                  {statusRascunho === 'salvando' && 'Salvando rascunho...'}
                  {statusRascunho === 'salvo' && '✓ Rascunho salvo automaticamente'}
                  {statusRascunho === 'erro' && '⚠ Não consegui salvar o rascunho automático'}
                </span>
              )}
              <button
                onClick={recomecar}
                className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Recomeçar
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
            <div>
              <label className="text-xs text-gray-500">Vistoria de 1 andar só? Preencha aqui uma vez</label>
              <input
                value={andarUnico}
                onChange={(e) => setAndarUnico(e.target.value)}
                placeholder="Ex: 17"
                className="mt-1 w-28 rounded-md border border-gray-300 px-2 py-1 text-sm"
              />
            </div>
            <button
              onClick={aplicarAndarUnico}
              disabled={!andarUnico.trim()}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Aplicar a todos os itens
            </button>
          </div>

          {andaresDistintos.length > 0 && (
            <div className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
              <p className="text-xs text-gray-500">
                Planta por andar — envie uma vez e marque, em cada pendência, o local exato na planta
              </p>
              <div className="flex flex-wrap gap-2">
                {andaresDistintos.map((andar) => (
                  <PlantaAndarUpload
                    key={andar}
                    andar={andar}
                    blob={resultado.plantas.get(andar)}
                    convertendo={convertendoPlanta === andar}
                    onSelecionar={(arquivo) => enviarPlanta(andar, arquivo)}
                  />
                ))}
              </div>
            </div>
          )}

          <p className="text-sm text-gray-500">
            Confira cada ocorrência abaixo — ambiente, tipo, descrição e fotos — antes de gerar o arquivo. Itens com
            pontos de atenção vêm destacados.
          </p>

          <datalist id="fornecedores-existentes">
            {fornecedores.map((nome) => (
              <option key={nome} value={nome} />
            ))}
          </datalist>

          <div className="flex flex-col gap-3">
            {resultado.itens.map((it, index) => (
              <div
                key={it.id}
                className={clsx(
                  'rounded-lg border bg-white p-4 shadow-sm',
                  it.alertas.length ? 'border-amber-300' : 'border-gray-200'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-gray-400">#{index + 1}</span>
                    <input
                      key={`ambiente-${it.id}`}
                      defaultValue={it.ambiente}
                      onBlur={(e) => atualizarEReordenar(it.id, { ambiente: e.target.value })}
                      placeholder="Ambiente"
                      className="w-40 rounded-md border border-gray-300 px-2 py-1 text-sm font-medium"
                    />
                    <input
                      key={`andar-${it.id}-${it.andar}`}
                      defaultValue={it.andar}
                      onBlur={(e) => atualizarEReordenar(it.id, { andar: e.target.value })}
                      placeholder="Andar"
                      className="w-20 rounded-md border border-gray-300 px-2 py-1 text-sm"
                    />
                    <select
                      value={it.item}
                      onChange={(e) => atualizarItem(it.id, { item: e.target.value as TipoItemVistoria })}
                      className="rounded-md border border-gray-300 px-2 py-1 text-sm"
                    >
                      {TIPOS.map((tipo) => (
                        <option key={tipo} value={tipo}>
                          {tipo}
                        </option>
                      ))}
                    </select>
                    <input
                      key={`fornecedor-${it.id}-${it.fornecedor}`}
                      defaultValue={it.fornecedor}
                      onBlur={(e) => atualizarFornecedor(it.id, e.target.value)}
                      placeholder="Fornecedor"
                      list="fornecedores-existentes"
                      className="w-36 rounded-md border border-gray-300 px-2 py-1 text-sm"
                    />
                  </div>
                  <button
                    onClick={() => removerItem(it.id)}
                    className="text-gray-400 hover:text-red-600"
                    aria-label="Remover ocorrência"
                  >
                    ✕
                  </button>
                </div>

                {it.alertas.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {it.alertas.map((alerta, i) => (
                      <li
                        key={i}
                        className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-800"
                      >
                        ⚠ {alerta}
                      </li>
                    ))}
                  </ul>
                )}

                <textarea
                  value={it.descricao}
                  onChange={(e) => atualizarItem(it.id, { descricao: e.target.value })}
                  placeholder="Descrição da ocorrência..."
                  rows={2}
                  className="mt-3 w-full resize-none rounded-md border border-gray-300 px-3 py-1.5 text-sm"
                />

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {it.fotos.map((nomeFoto) => {
                    const blob = resultado.fotos.get(nomeFoto)
                    if (!blob) return null
                    return (
                      <FotoMiniatura
                        key={nomeFoto}
                        blob={blob}
                        onRemover={() => removerFoto(it.id, nomeFoto)}
                        onEditar={() => setEditandoFoto({ itemId: it.id, nomeFoto })}
                      />
                    )
                  })}
                  <FotoAdicionar onSelecionar={(arquivos) => adicionarFotos(it.id, arquivos)} />

                  {resultado.plantas.has(it.andar) && (
                    <button
                      type="button"
                      onClick={() => setEditandoPlantaItemId(it.id)}
                      className={clsx(
                        'ml-2 rounded-md border px-3 py-1.5 text-sm font-medium',
                        it.pontoPlanta
                          ? 'border-teal-300 bg-teal-50 text-teal-700 hover:bg-teal-100'
                          : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                      )}
                    >
                      📍 {it.pontoPlanta ? 'Local marcado' : 'Marcar local na planta'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="sticky bottom-4 mt-2 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-gray-200 bg-white/95 p-3 shadow-lg backdrop-blur">
            {salvo && (
              <span className="mr-auto text-sm font-medium text-green-700">
                ✓ Excel e PDF salvos no projeto
              </span>
            )}
            <button
              onClick={baixarPdf}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              ⬇ Baixar PDF
            </button>
            <button
              onClick={baixarExcel}
              disabled={gerandoExcel}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              {gerandoExcel ? 'Gerando...' : '⬇ Baixar Excel'}
            </button>
            <button
              onClick={salvarNoProjeto}
              disabled={salvando || salvo}
              title={salvo ? 'Edite algo na revisão para poder salvar de novo' : undefined}
              className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {salvando ? 'Salvando Excel e PDF...' : salvo ? '✓ Salvo' : 'Salvar no projeto'}
            </button>
          </div>
        </div>
      )}

      {editandoFoto && blobFotoEditando && (
        <EditorFotoVistoria
          blob={blobFotoEditando}
          onSalvar={(novoBlob) => {
            salvarFotoEditada(editandoFoto.itemId, editandoFoto.nomeFoto, novoBlob)
            setEditandoFoto(null)
          }}
          onFechar={() => setEditandoFoto(null)}
        />
      )}

      {itemEditandoPlanta && blobPlantaEditando && (
        <EditorPlantaVistoria
          blob={blobPlantaEditando}
          pontoInicial={itemEditandoPlanta.pontoPlanta}
          onSalvar={(ponto) => salvarPontoPlanta(itemEditandoPlanta.id, ponto)}
          onRemover={() => removerPontoPlanta(itemEditandoPlanta.id)}
          onFechar={() => setEditandoPlantaItemId(null)}
        />
      )}
    </div>
  )
}
