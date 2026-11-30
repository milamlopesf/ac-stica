'use client'

import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent, ReactNodeViewRenderer, NodeViewWrapper, type Editor, type NodeViewProps } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Placeholder from '@tiptap/extension-placeholder'
import TiptapImage from '@tiptap/extension-image'
import clsx from 'clsx'
import { createClient } from '@/lib/supabase/client'
import { enviarImagemEditor, urlAssinadaImagemEditor } from '@/lib/utils/imagensEditor'

function ImagemView({ node }: NodeViewProps) {
  const supabase = createClient()
  const caminho = node.attrs.caminho as string | null
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    if (!caminho) return
    urlAssinadaImagemEditor(supabase, caminho)
      .then((u) => {
        if (ativo) setUrl(u)
      })
      .catch(() => {})
    return () => {
      ativo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caminho])

  return (
    <NodeViewWrapper as="span" className="inline-block max-w-full align-bottom">
      {url ? (
        <img src={url} alt={node.attrs.alt ?? ''} className="max-w-full rounded-md" />
      ) : (
        <span className="inline-block h-24 w-32 animate-pulse rounded-md bg-gray-100" />
      )}
    </NodeViewWrapper>
  )
}

const ImagemComUrlAssinada = TiptapImage.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      src: { default: null },
      caminho: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-caminho'),
        renderHTML: (attrs) => (attrs.caminho ? { 'data-caminho': attrs.caminho } : {}),
      },
    }
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImagemView)
  },
})

function BotaoBarra({
  ativo,
  onClick,
  titulo,
  children,
}: {
  ativo: boolean
  onClick: () => void
  titulo: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={titulo}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={clsx(
        'flex h-7 min-w-7 items-center justify-center rounded px-1.5 text-sm font-medium',
        ativo ? 'bg-gray-200 text-gray-900' : 'text-gray-600 hover:bg-gray-100'
      )}
    >
      {children}
    </button>
  )
}

function Barra({ editor, onInserirImagem }: { editor: Editor; onInserirImagem?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-gray-200 p-1.5">
      <select
        value={
          editor.isActive('heading', { level: 1 })
            ? 'h1'
            : editor.isActive('heading', { level: 2 })
              ? 'h2'
              : editor.isActive('heading', { level: 3 })
                ? 'h3'
                : 'p'
        }
        onMouseDown={(e) => e.preventDefault()}
        onChange={(e) => {
          const v = e.target.value
          if (v === 'p') editor.chain().focus().setParagraph().run()
          else editor.chain().focus().toggleHeading({ level: Number(v[1]) as 1 | 2 | 3 }).run()
        }}
        className="mr-1 h-7 rounded border border-gray-200 bg-white px-1 text-xs text-gray-700"
      >
        <option value="p">Texto</option>
        <option value="h1">Título 1</option>
        <option value="h2">Título 2</option>
        <option value="h3">Título 3</option>
      </select>

      <div className="mx-1 h-5 w-px bg-gray-200" />

      <BotaoBarra
        titulo="Negrito"
        ativo={editor.isActive('bold')}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <strong>B</strong>
      </BotaoBarra>
      <BotaoBarra
        titulo="Itálico"
        ativo={editor.isActive('italic')}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <em>I</em>
      </BotaoBarra>
      <BotaoBarra
        titulo="Sublinhado"
        ativo={editor.isActive('underline')}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <span className="underline">U</span>
      </BotaoBarra>
      <BotaoBarra
        titulo="Tachado"
        ativo={editor.isActive('strike')}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <span className="line-through">S</span>
      </BotaoBarra>
      <BotaoBarra
        titulo="Código"
        ativo={editor.isActive('code')}
        onClick={() => editor.chain().focus().toggleCode().run()}
      >
        {'</>'}
      </BotaoBarra>

      <div className="mx-1 h-5 w-px bg-gray-200" />

      <BotaoBarra
        titulo="Lista"
        ativo={editor.isActive('bulletList')}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        •≡
      </BotaoBarra>
      <BotaoBarra
        titulo="Lista numerada"
        ativo={editor.isActive('orderedList')}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        1.
      </BotaoBarra>

      <div className="mx-1 h-5 w-px bg-gray-200" />

      <BotaoBarra
        titulo="Alinhar à esquerda"
        ativo={editor.isActive({ textAlign: 'left' })}
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
      >
        ≡
      </BotaoBarra>
      <BotaoBarra
        titulo="Centralizar"
        ativo={editor.isActive({ textAlign: 'center' })}
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
      >
        ≣
      </BotaoBarra>
      <BotaoBarra
        titulo="Alinhar à direita"
        ativo={editor.isActive({ textAlign: 'right' })}
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
      >
        ≡
      </BotaoBarra>

      {onInserirImagem && (
        <>
          <div className="mx-1 h-5 w-px bg-gray-200" />
          <BotaoBarra titulo="Inserir imagem" ativo={false} onClick={onInserirImagem}>
            🖼
          </BotaoBarra>
        </>
      )}
    </div>
  )
}

export function RichTextEditor({
  value,
  onChange,
  onBlur,
  editable = true,
  mostrarBarra = editable,
  placeholder,
  className,
  pastaImagens,
  autoFocar = false,
}: {
  value: string
  onChange?: (html: string) => void
  onBlur?: (html: string) => void
  editable?: boolean
  mostrarBarra?: boolean
  placeholder?: string
  className?: string
  /** Quando definido, habilita colar/soltar/inserir imagens, guardadas nesta pasta do bucket. */
  pastaImagens?: string
  /** Foca o editor assim que ele montar (ex.: ao entrar em modo de edição). */
  autoFocar?: boolean
}) {
  const supabase = createClient()
  const inputImagemRef = useRef<HTMLInputElement>(null)
  const [enviandoImagem, setEnviandoImagem] = useState(false)

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
      ImagemComUrlAssinada,
    ],
    content: value,
    editable,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange?.(editor.getHTML()),
    onBlur: ({ editor }) => onBlur?.(editor.getHTML()),
    editorProps: {
      attributes: {
        class: clsx(
          'rich-text-content prose prose-sm max-w-none focus:outline-none',
          mostrarBarra ? 'px-3 py-2' : 'py-0.5'
        ),
      },
      handlePaste: (_view, event) => {
        if (!pastaImagens) return false
        const arquivo = Array.from(event.clipboardData?.items ?? [])
          .find((item) => item.type.startsWith('image/'))
          ?.getAsFile()
        if (!arquivo) return false
        event.preventDefault()
        inserirImagem(arquivo)
        return true
      },
      handleDrop: (_view, event) => {
        if (!pastaImagens) return false
        const arquivo = Array.from(event.dataTransfer?.files ?? []).find((f) =>
          f.type.startsWith('image/')
        )
        if (!arquivo) return false
        event.preventDefault()
        inserirImagem(arquivo)
        return true
      },
    },
  })

  async function inserirImagem(arquivo: File) {
    if (!editor || !pastaImagens) return
    setEnviandoImagem(true)
    try {
      const caminho = await enviarImagemEditor(supabase, pastaImagens, arquivo)
      editor.chain().focus().insertContent({ type: 'image', attrs: { caminho } }).run()
    } catch (erro) {
      alert(`Erro ao enviar imagem: ${erro instanceof Error ? erro.message : ''}`)
    } finally {
      setEnviandoImagem(false)
    }
  }

  useEffect(() => {
    if (!editor) return
    const atual = editor.getHTML()
    if (value !== atual) {
      editor.commands.setContent(value, { emitUpdate: false })
    }
  }, [value, editor])

  useEffect(() => {
    editor?.setEditable(editable)
  }, [editable, editor])

  useEffect(() => {
    if (autoFocar && editor) editor.commands.focus('end')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  if (!editor) return null

  return (
    <div
      className={clsx(
        'overflow-hidden',
        mostrarBarra && 'rounded-md border border-gray-300 bg-white',
        className
      )}
    >
      {mostrarBarra && (
        <Barra
          editor={editor}
          onInserirImagem={pastaImagens ? () => inputImagemRef.current?.click() : undefined}
        />
      )}
      <EditorContent editor={editor} />
      {enviandoImagem && <p className="px-3 pb-2 text-xs text-gray-400">Enviando imagem...</p>}
      {pastaImagens && (
        <input
          ref={inputImagemRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const arquivo = e.target.files?.[0]
            if (arquivo) inserirImagem(arquivo)
            e.target.value = ''
          }}
          className="hidden"
        />
      )}
    </div>
  )
}
