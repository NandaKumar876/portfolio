import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { published } from '@/lib/journal-store'
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = (await published()).posts.find((p) => p.slug === slug)
  if (!post) return new Response(null, { status: 404 })
  const data = await readFile(
    join(
      process.cwd(),
      'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff',
    ),
  )
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#080809',
        color: '#e5e5e7',
        width: '100%',
        height: '100%',
        padding: 76,
        fontSize: 26,
        letterSpacing: 4,
      }}
    >
      <div>NANDA KUMAR R · BETWEEN COMMITS.</div>
      <div
        style={{
          fontFamily: 'Cormorant',
          letterSpacing: -1,
          fontSize: post.title.length > 65 ? 62 : 84,
          lineHeight: 1.05,
        }}
      >
        {post.title.length > 105 ? post.title.slice(0, 104) + '…' : post.title}
      </div>
      <div>nandakumar.dev</div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: 'Cormorant', data, weight: 500 }],
      headers: { 'Cache-Control': 'no-store' },
    },
  )
}
