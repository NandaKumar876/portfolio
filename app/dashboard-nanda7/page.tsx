import { canPreview } from '@/lib/journal-preview'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { AdminDashboard } from '@/components/AdminDashboard'
import { getPortfolioData } from '@/lib/portfolio'
import { getProjects } from '@/lib/projects'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'Admin — Nanda',
  description: 'Portfolio admin console for profile, resume, certificates, projects and management.',
}

export default async function AdminPage() {
  if (!await canPreview()) redirect('/dashboard-nanda7/login')
  const [content, projects] = await Promise.all([
    getPortfolioData(),
    getProjects(),
  ])

  return (
    <section className="page admin-page">
      <AdminDashboard initialContent={content} initialProjects={projects} />
    </section>
  )
}
