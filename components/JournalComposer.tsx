'use client'
import { useEffect, useRef, useState } from 'react'
import { Node, useEditor, EditorContent, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { safeLink, video } from '@/lib/journal'
const Photo = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: { default: 'center' },
      width: {
        default: 100,
        renderHTML: (attrs) => ({
          style:
            'width:' +
            attrs.width +
            '%;margin-left:' +
            (attrs.align === 'left' ? '0' : 'auto') +
            ';margin-right:' +
            (attrs.align === 'right' ? '0' : 'auto'),
        }),
      },
    }
  },
})
const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  renderHTML: () => ['aside', 0],
})
const Gallery = Node.create({
  name: 'gallery',
  group: 'block',
  content: 'image+',
  renderHTML: () => ['section', 0],
})
const Video = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  addAttributes: () => ({ src: { default: '' }, title: { default: '' } }),
  renderHTML: ({ node }) => ['div', { 'data-video': 'true' }, 'Video · ' + node.attrs.src],
})

type Props = {
  initial: JSONContent
  change: (v: JSONContent) => void
  upload: (file: File) => Promise<string>
  media: string[]
}
export default function Composer({ initial, change, upload, media }: Props) {
  const [slash, menu] = useState(false)
  const [library, show] = useState(false)
  const [selected, pick] = useState<string[]>([])
  const [photo, set] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const editor = useEditor({
    immediatelyRender: false,
    content: initial,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false } }),
      Photo,
      Callout,
      Video,
      Gallery,
      TableKit,
    ],
    onUpdate: ({ editor }) => change(editor.getJSON()),
    onSelectionUpdate: ({ editor }) => set(editor.isActive('image')),
    editorProps: {
      attributes: { 'aria-label': 'Article content', role: 'textbox', 'aria-multiline': 'true' },
      handleKeyDown: (view, e) => {
        if (e.key === '/' && !e.ctrlKey && !e.metaKey && view.state.selection.$from.parentOffset === 0 && !view.state.selection.$from.parent.type.spec.code) {
          menu(true)
          return true
        }
        return false
      },
      handlePaste: (_, e) => accept(e.clipboardData?.files),
      handleDrop: (_, e) => accept(e.dataTransfer?.files),
      transformPastedHTML: (html) => html.replace(/<img\b[^>]*>/gi, ''),
    },
  })
  useEffect(() => {
    if (slash) popup.current?.querySelector('button')?.focus()
  }, [slash])
  function insert(srcs: string[]) {
    if (!srcs.length || !editor) return
    const nodes: JSONContent[] = []
    for (const src of srcs) {
      const alt = prompt('Describe image ' + (nodes.length + 1) + ' for screen readers')?.trim()
      if (!alt) return
      const title = prompt('Optional caption') || ''
      nodes.push({ type: 'image', attrs: { src, alt, title } })
    }
    editor
      .chain()
      .focus()
      .insertContent([
        nodes.length > 1 ? { type: 'gallery', content: nodes } : nodes[0],
        { type: 'paragraph' },
      ])
      .run()
    show(false)
    pick([])
  }
  function accept(files?: FileList | null) {
    const images = Array.from(files || []).filter((f) => f.type.startsWith('image/'))
    if (!images.length) return false
    void (async () => {
      const srcs: string[] = []
      try {
        for (const f of images) srcs.push(await upload(f))
        insert(srcs)
      } catch {}
    })()
    return true
  }
  if (!editor) return <p>Loading editor…</p>
  const chain = () => editor.chain().focus()
  const actions: Record<string, () => unknown> = {
    Paragraph: () => chain().setParagraph().run(),
    H2: () => chain().toggleHeading({ level: 2 }).run(),
    H3: () => chain().toggleHeading({ level: 3 }).run(),
    H4: () => chain().toggleHeading({ level: 4 }).run(),
    Bold: () => chain().toggleBold().run(),
    Italic: () => chain().toggleItalic().run(),
    Underline: () => chain().toggleUnderline().run(),
    Link: () => {
      const href = prompt('Link URL, or leave empty to remove', editor.getAttributes('link').href || '')
      if (href === null) return
      if (!href) return chain().extendMarkRange('link').unsetLink().run()
      if (!safeLink.safeParse(href).success) return alert('Use an http, https, mailto or internal link')
      return chain().extendMarkRange('link').setLink({ href }).run()
    },
    Bullets: () => chain().toggleBulletList().run(),
    Numbered: () => chain().toggleOrderedList().run(),
    Quote: () => chain().toggleBlockquote().run(),
    Callout: () => chain().toggleWrap('callout').run(),
    Code: () => chain().toggleCode().run(),
    'Code block': () => {
      const language = prompt('Language, for example typescript', 'typescript')
      if (language !== null) chain().toggleCodeBlock({ language }).run()
    },
    Divider: () => chain().setHorizontalRule().run(),
    Table: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    '+ Row': () => chain().addRowAfter().run(),
    '+ Column': () => chain().addColumnAfter().run(),
    'Remove table': () => chain().deleteTable().run(),
    'Image / gallery': () => file.current?.click(),
    Library: () => show(!library),
    Video: () => {
      const src = prompt('YouTube video ID or numeric Vimeo ID')
      if (!src) return
      const url = /^\d{1,10}$/.test(src)
        ? 'https://player.vimeo.com/video/' + src
        : 'https://www.youtube-nocookie.com/embed/' + src
      if (video.safeParse(url).success)
        chain()
          .insertContent({ type: 'video', attrs: { src: url, title: prompt('Video title') || 'Video' } })
          .run()
      else alert('Invalid video ID')
    },
    Undo: () => chain().undo().run(),
    Redo: () => chain().redo().run(),
  }
  return (
    <div className="ja-compose">
      <input
        hidden
        ref={file}
        type="file"
        multiple
        accept="image/webp,image/jpeg,image/avif,image/png"
        onChange={(e) => {
          accept(e.target.files)
          e.target.value = ''
        }}
      />
      <div
        className={'ja-tools ja-row' + (slash ? ' ja-popup' : '')}
        ref={popup}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            menu(false)
            editor.commands.focus()
          }
        }}
      >
        {slash && (
          <button
            onClick={() => {
              menu(false)
              chain().insertContent('/').run()
            }}
          >
            Insert /
          </button>
        )}
        {Object.entries(actions).map(([name, action]) => (
          <button
            key={name}
            type="button"
            disabled={['+ Row', '+ Column', 'Remove table'].includes(name) && !editor.isActive('table')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              menu(false)
              action()
            }}
          >
            {name}
          </button>
        ))}
        {photo && (
          <>
            {['left', 'center', 'right'].map((align) => (
              <button key={align} onClick={() => chain().updateAttributes('image', { align }).run()}>
                {align}
              </button>
            ))}
            <label>
              Width %
              <input
                type="range"
                min={15}
                max={100}
                defaultValue={editor.getAttributes('image').width}
                onChange={(e) =>
                  chain()
                    .updateAttributes('image', { width: Number(e.target.value) })
                    .run()
                }
              />
            </label>
            <button
              onClick={() => {
                const a = editor.getAttributes('image')
                const alt = prompt('Alternative text', a.alt)
                if (alt)
                  chain()
                    .updateAttributes('image', { alt, title: prompt('Caption', a.title) || '' })
                    .run()
              }}
            >
              Caption & alt
            </button>
          </>
        )}
      </div>
      {library && (
        <div className="ja-media">
          {media.map((src) => (
            <button
              key={src}
              aria-pressed={selected.includes(src)}
              onClick={() =>
                pick(selected.includes(src) ? selected.filter((i) => i !== src) : [...selected, src])
              }
            >
              <img src={src} alt="Select image" />
            </button>
          ))}
          <button disabled={!selected.length} onClick={() => insert(selected)}>
            Insert selected
          </button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  )
}
