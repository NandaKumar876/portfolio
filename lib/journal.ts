import { z } from 'zod'
import type { JSONContent } from '@tiptap/react'

export const origin = 'https://www.nandakumar.dev'
export const slugify = (v: string) =>
  v
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 110)
    .replace(/^-|-$/g, '')
export const dateLabel = (s: string) =>
  new Date(s).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
export function plain(n: JSONContent): string {
  return (
    n.text ?? n.content?.map(plain).join(n.type === 'paragraph' || n.type === 'heading' ? '' : ' ') ?? ''
  )
}
export function counts(n: JSONContent) {
  const words = plain(n).trim().split(/\s+/).filter(Boolean).length
  return { words, minutes: Math.max(1, Math.ceil(words / 220)) }
}
export const mediaPath = z.string().regex(/^\/api\/journal\/media\/[a-f0-9-]{36}$/)
const optionalImage = z.union([mediaPath, z.literal('')])
const short = z.string().max(200)
const id = z.string().uuid()
const tags = z.array(z.string().trim().min(1).max(80)).max(30)
export const video = z
  .string()
  .regex(
    /^https:\/\/(?:www\.youtube-nocookie\.com\/embed\/[\w-]{11}|player\.vimeo\.com\/video\/\d{1,14})$/,
  )
export const safeLink = z
  .string()
  .max(2048)
  .regex(/^(https?:\/\/|mailto:|\/(?![\/\\])|#)[^\s<>]+$/i)
const mark = z
  .object({
    type: z.enum(['bold', 'italic', 'underline', 'strike', 'code', 'link']),
    attrs: z.object({ href: safeLink }).optional(),
  })
  .refine((m) => m.type !== 'link' || !!m.attrs)
const node: z.ZodType<JSONContent> = z.lazy(() =>
  z
    .object({
      type: z.enum([
        'doc',
        'paragraph',
        'heading',
        'blockquote',
        'bulletList',
        'orderedList',
        'listItem',
        'codeBlock',
        'text',
        'hardBreak',
        'horizontalRule',
        'image',
        'table',
        'tableRow',
        'tableCell',
        'tableHeader',
        'callout',
        'video',
        'gallery',
      ]),
      text: z.string().min(1).max(100000).optional(),
      marks: z.array(mark).max(8).optional(),
      attrs: z
        .object({
          level: z.number().int().min(2).max(4).optional(),
          language: z.string().max(30).nullish(),
          src: z.string().max(180).optional(),
          alt: short.nullish(),
          title: short.nullish(),
          align: z.enum(['left', 'center', 'right']).nullish(),
          width: z.number().int().min(15).max(100).nullish(),
          start: z.number().int().min(1).max(99999).optional(),
          colspan: z.number().int().min(1).max(50).optional(),
          rowspan: z.number().int().min(1).max(50).optional(),
        })
        .optional(),
      content: z.array(node).max(3000).optional(),
    })
    .superRefine((n, c) => {
      const a = n.attrs
      if (
        (n.type === 'image' && (!mediaPath.safeParse(a?.src).success || !a?.alt?.trim())) ||
        (n.type === 'video' && !video.safeParse(a?.src).success) ||
        (n.type === 'text' && !n.text) ||
        (n.type === 'heading' && !a?.level)
      )
        c.addIssue({ code: 'custom', message: 'Invalid block or missing image alt text' })
    }),
)
function bounded(value: unknown, depth = 0): boolean {
  if (depth > 40) return false
  return !value || typeof value !== 'object' || Object.values(value).every((v) => bounded(v, depth + 1))
}
export const documentSchema = z
  .unknown()
  .refine((v) => bounded(v), 'Document too deeply nested')
  .pipe(node)
  .refine((v) => v.type === 'doc')
export const fields = z.object({
  id,
  title: short,
  slug: z
    .string()
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .refine((s) => !['moments', 'rss', 'preview', 'card'].includes(s), 'Reserved slug'),
  subtitle: z.string().max(350),
  excerpt: z.string().max(600),
  cover: optionalImage,
  alt: short,
  ogImage: optionalImage,
  seoTitle: short,
  seoDescription: z.string().max(400),
  categories: tags,
  tags,
  projects: tags,
  featured: z.boolean(),
  publishedAt: z.union([z.string().datetime(), z.literal('')]),
})
export const photoSchema = z.object({
  id,
  title: short,
  src: mediaPath,
  alt: short.refine((s) => !!s.trim()),
  caption: z.string().max(600),
  location: short,
  story: z.string().max(3000),
  date: z.string().date(),
  article: z.union([id, z.literal('')]),
  published: z.boolean(),
})
export type Photo = z.infer<typeof photoSchema>
export type Fields = z.infer<typeof fields>
export type Story = Fields & { key: string; updated: string; minutes: number; images: string[] }
export type Entry = {
  draft: Story
  live?: Story
  scheduled?: Story
  archived: boolean
  created: string
  history: Story[]
}
export type Library = {
  version: number
  entries: Entry[]
  categories: string[]
  photos: Photo[]
  media: string[]
}
export const emptyLibrary = (): Library => ({
  version: 0,
  entries: [],
  photos: [],
  media: [],
  categories: ['Engineering', 'Build Logs', 'Hackathons', 'Experiences', 'Personal', 'Short Notes'],
})
export function blank(): Fields {
  return {
    id: crypto.randomUUID(),
    title: '',
    slug: '',
    subtitle: '',
    excerpt: '',
    cover: '',
    alt: '',
    ogImage: '',
    seoTitle: '',
    seoDescription: '',
    categories: [],
    tags: [],
    projects: [],
    featured: false,
    publishedAt: '',
  }
}
export type Releases = Pick<Library, 'categories' | 'photos'> & {
  entries: Pick<Entry, 'archived' | 'live' | 'scheduled'>[]
}
export function visible(db: Pick<Releases, 'entries'>, now = Date.now()) {
  const posts = db.entries
    .flatMap((e) =>
      e.archived
        ? []
        : [e.scheduled && Date.parse(e.scheduled.publishedAt) <= now ? e.scheduled : e.live],
    )
    .filter((p): p is Story => !!p && Date.parse(p.publishedAt) <= now)
  return posts.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
}
export function snapshots(e: Entry) {
  return [e.draft, ...e.history, ...(e.live ? [e.live] : []), ...(e.scheduled ? [e.scheduled] : [])]
}
export const matches = (s: Story, q: string) =>
  [s.title, s.subtitle, s.excerpt, ...s.categories, ...s.tags]
    .join(' ')
    .toLowerCase()
    .includes(q.toLowerCase())
export type Metrics = Record<string, Record<string, number>>
