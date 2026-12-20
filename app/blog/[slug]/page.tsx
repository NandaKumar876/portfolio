import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { Article } from '@/components/JournalArticle'
import { origin, type Story } from '@/lib/journal'
import { published } from '@/lib/journal-store'
type Props = { params: Promise<{ slug: string }> }
async function find({ params }: Props) {
  const { slug } = await params
  const { posts } = await published()
  const post = posts.find((s) => s.slug === slug)
  if (!post) notFound()
  return { post, posts }
}
const image = (p: Story) => origin + (p.ogImage || '/blog/' + p.slug + '/card')
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { post: p } = await find(props)
  const title = p.seoTitle || p.title,
    description = p.seoDescription || p.excerpt,
    url = origin + '/blog/' + p.slug
  return {
    title,
    description,
    authors: [{ name: 'Nanda Kumar R', url: origin }],
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description,
      url,
      images: [image(p)],
      publishedTime: p.publishedAt,
      modifiedTime: p.updated > p.publishedAt ? p.updated : p.publishedAt,
      authors: ['Nanda Kumar R'],
      tags: p.tags,
    },
    twitter: { card: 'summary_large_image', title, description, images: [image(p)] },
  }
}
export default async function Page(props: Props) {
  const { post, posts } = await find(props)
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    dateModified: post.updated > post.publishedAt ? post.updated : post.publishedAt,
    image: image(post),
    mainEntityOfPage: origin + '/blog/' + post.slug,
    author: { '@type': 'Person', name: 'Nanda Kumar R', url: origin },
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
      />
      <Article post={post} posts={posts} />
    </>
  )
}
