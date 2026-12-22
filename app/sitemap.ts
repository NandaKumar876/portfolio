import type { MetadataRoute } from 'next'
import { getProjects } from '@/lib/projects'
import { published } from '@/lib/journal-store'
import { origin } from '@/lib/journal'
export const dynamic = 'force-dynamic'
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, data] = await Promise.all([getProjects(), published().catch(() => null)])
  return [
    ...[
      '',
      '/work',
      '/about',
      '/services',
      '/contact',
      '/certificates',
      '/resume',
      '/blog',
      ...(data?.photos.length ? ['/blog/moments'] : []),
      ...projects.map((p) => '/work/' + p.slug),
    ].map((path) => ({ url: origin + path })),
    ...(data?.posts || []).map((p) => ({
      url: origin + '/blog/' + p.slug,
      lastModified: new Date(Math.max(Date.parse(p.updated), Date.parse(p.publishedAt))),
    })),
  ]
}
