import { origin } from '@/lib/journal'
import { published } from '@/lib/journal-store'
function escapeXml(v: string) {
  return v
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}
export async function GET() {
  const { posts } = await published()
  const root = origin + '/blog'
  const items = posts.map(
    (p) =>
      `<item><title>${escapeXml(p.title)}</title><description>${escapeXml(p.excerpt)}</description><pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate><link>${root}/${p.slug}</link><guid>${root}/${p.slug}</guid></item>`,
  )
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Between Commits.</title><link>${root}</link><description>Personal Journal of Nanda Kumar R</description>${items.join('')}</channel></rss>`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'no-store' } },
  )
}
