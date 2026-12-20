import { notFound } from 'next/navigation'
import { canPreview } from '@/lib/journal-preview'
import { read } from '@/lib/journal-store'
import { snapshots } from '@/lib/journal'
import { Article } from '@/components/JournalArticle'
import '@/app/blog/journal.css'
export const metadata = { robots: { index: false, follow: false } }
export default async function Preview({ params }: { params: Promise<{ key: string }> }) {
  if (!(await canPreview())) notFound()
  const { key } = await params
  const p = (await read()).db.entries.flatMap(snapshots).find((s) => s.key === key)
  if (!p) notFound()
  return <Article post={p} preview />
}
