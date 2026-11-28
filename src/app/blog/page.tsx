import type { Metadata } from 'next'
import Link from 'next/link'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { BlogCard } from '@/components/ui/BlogCard'
import { CallToActionCard } from '@/components/ui/CallToActionCard'
import { getAllPosts } from '@/lib/blog'
import { getLocationsLandingPath } from '@/lib/locations'
import { DEFAULT_ROBOTS, buildCanonical, buildOgMetadata, buildTwitterMetadata } from '@/lib/seo'
import {
  buildBreadcrumbGraph,
  buildItemListGraph,
  serializeJsonLd,
} from '@/lib/structured-data'
import { BLOG_DEFAULT_OG_IMAGE, SEO_LOCATION_WITH_STATE, WHATSAPP_URL } from '@/constants'

// Scheduled posts (future publishDate) go live without a redeploy: pages
// that list or render posts regenerate at most once an hour.
export const revalidate = 3600

const BLOG_TITLE = `Blog de coloproctologia em ${SEO_LOCATION_WITH_STATE} | Dra. Dayara`
const BLOG_DESCRIPTION =
  'Conteúdos sobre hemorroidas, fissura anal, fístula, HPV perianal, cisto pilonidal e tecnologias minimamente invasivas em coloproctologia.'

export const metadata: Metadata = {
  title: BLOG_TITLE,
  description: BLOG_DESCRIPTION,
  alternates: {
    canonical: buildCanonical('/blog'),
  },
  openGraph: buildOgMetadata({
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    url: buildCanonical('/blog'),
    image: BLOG_DEFAULT_OG_IMAGE,
  }),
  twitter: buildTwitterMetadata({
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    image: BLOG_DEFAULT_OG_IMAGE,
  }),
  robots: DEFAULT_ROBOTS,
}

export default function BlogPage() {
  const posts = getAllPosts()
  const locationPath = getLocationsLandingPath()
  const breadcrumbGraph = buildBreadcrumbGraph([
    { label: 'Início', href: '/' },
    { label: 'Blog' },
  ])
  const itemListGraph = buildItemListGraph(
    'Artigos de coloproctologia',
    posts.map((post) => ({
      name: post.title,
      href: `/blog/${post.slug}`,
    })),
  )

  return (
    <main id="main-content" className="min-h-screen bg-cream py-8 lg:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            '@context': 'https://schema.org',
            '@graph': [breadcrumbGraph, itemListGraph],
          }),
        }}
      />

      <section className="container">
        <Breadcrumb items={[{ label: 'Início', href: '/' }, { label: 'Blog' }]} />

        <div className="mb-14 text-left">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-copper">
            Conteúdo médico em português claro
          </p>
          <h1 className="mb-6 text-4xl font-semibold leading-tight text-teal lg:text-6xl">
            Blog da Dra. Dayara Salomão
          </h1>
          <p className="max-w-4xl text-lg leading-relaxed text-gray-700 lg:text-xl">
            Orientações sobre doenças anorretais, procedimentos modernos e cuidados em
            coloproctologia para ajudar você a tomar decisões com mais segurança.
          </p>
          <nav aria-label="Atalhos de conteúdo" className="mt-7 flex flex-wrap gap-3">
            <Link href="/tratamentos" className="btn btn-primary">
              Explorar tratamentos
            </Link>
            <Link href={locationPath} className="btn btn-ghost border border-copper/30 text-copper">
              Atendimento em Campo Grande, MS
            </Link>
            <Link href="/perguntas-frequentes" className="btn btn-ghost border border-teal/20 text-teal">
              Perguntas frequentes
            </Link>
          </nav>
        </div>

        {posts.length === 0 ? (
          <div className="rounded-[2rem] border border-beige bg-white/90 px-8 py-16 text-center shadow-sm">
            <h2 className="mb-3 text-2xl font-semibold text-teal">Em breve</h2>
            <p className="mx-auto max-w-2xl text-base leading-relaxed text-gray-700">
              Novos artigos serão publicados aqui com orientações seguras e atualizadas
              sobre coloproctologia.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
            {posts.map((post, index) => (
              <BlogCard key={post.slug} post={post} priority={index < 2} />
            ))}
          </div>
        )}

        <div className="mt-16">
          <CallToActionCard
            eyebrow="Ainda com dúvidas?"
            title="Nenhum artigo substitui uma boa consulta."
            body="Se algum sintoma te preocupa, agende uma avaliação. O cuidado começa por escutar você."
            tone="teal"
            actions={
              <>
                <Link
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-conversion="whatsapp-blog-index"
                  className="btn btn-soft"
                >
                  Agendar consulta
                </Link>
                <Link
                  href="/tratamentos"
                  className="btn border border-white/25 text-white hover:bg-white/10"
                >
                  Ver tratamentos
                </Link>
              </>
            }
          />
        </div>

        <div className="pt-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center font-medium text-copper transition-colors hover:text-teal"
          >
            ← Voltar ao início
          </Link>
        </div>
      </section>
    </main>
  )
}
