import { randomBytes } from 'node:crypto'
import type { NextConfig } from 'next'

const isDevelopment = process.env.NODE_ENV === 'development'

const nextConfig: NextConfig = {
  // `next dev` binds every interface, and Next treats 127.0.0.1 as a different
  // origin from localhost — it then blocks the HMR socket and the client bundle
  // never hydrates, so every interactive element looks silently broken. The e2e
  // suite defaults to 127.0.0.1, so without this a reused dev server fails.
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  // Inlined into both the proxy and the Markdown helper at build time so the
  // helper can tell a real rewrite from a direct request with spoofed headers.
  // A fresh value per build is fine: both bundles come from the same build.
  env: {
    MARKDOWN_REWRITE_TOKEN: process.env.MARKDOWN_REWRITE_TOKEN || randomBytes(24).toString('hex'),
  },
  images: {
    qualities: [75, 85, 100],
  },
  // The Markdown handler reads blog sources at request time (see src/proxy.ts).
  // Pages that list or render posts also read them at request time when they
  // revalidate, which is how a scheduled post goes live on its date.
  outputFileTracingIncludes: {
    '/**': ['./content/posts/**/*.md'],
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'dayarasalomao.vercel.app',
          },
        ],
        destination: 'https://www.dayarasalomao.com.br/:path*',
        permanent: true,
      },
      // Consolidated duplicates. Both posts covered anal itching with
      // near-identical structure, and each listed the other's primary
      // keyword as its own secondary — so the two split the ranking signal
      // instead of one of them earning it. 301 keeps the retired URL's
      // equity, which matters: it was live and indexed.
      {
        source: '/blog/coceira-anal-persistente-causas-sinal-alerta',
        destination: '/blog/prurido-anal-causas-cuidados',
        permanent: true,
      },
      // Retired 2026-11-26: the doctor does not follow inflammatory bowel
      // disease (Crohn, ulcerative colitis) and asked for the topic to leave
      // the site. 301 to the nearest hub keeps any inbound link useful
      // without promising care she does not provide.
      {
        source: '/tratamentos/acompanhamento-doencas-inflamatorias-intestinais',
        destination: '/tratamentos',
        permanent: true,
      },
      {
        source: '/blog/doencas-inflamatorias-intestinais-crohn-retocolite',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/blog/historico-crohn-retocolite-familia-acompanhamento-coloproctologista',
        destination: '/blog',
        permanent: true,
      },
      // Conventional trust-anchor paths that agents probe before recommending
      // a business. They point at the existing Portuguese pages so canonicals
      // stay unchanged; with a single location, its page is the contact page.
      { source: '/about', destination: '/sobre', permanent: true },
      { source: '/contact', destination: '/locais-de-atendimento/campo-grande', permanent: true },
      { source: '/contato', destination: '/locais-de-atendimento/campo-grande', permanent: true },
      { source: '/privacy', destination: '/politica-privacidade', permanent: true },
    ]
  },
  async headers() {
    return [
      // Utility pages stay out of search results without touching canonical
      // pages, article images or social preview fetches. Deliberately no rule
      // for `/api/:path*`: `next dev` matches config headers against the
      // rewritten path, which would noindex the Markdown variant of canonical
      // URLs. The Markdown helper sets noindex on its own 404s instead.
      { source: '/design-system', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/politica-privacidade', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      // Generated social cards are fetched by crawlers but are not search
      // results. Social scrapers ignore X-Robots-Tag, so link previews keep
      // working; article images live under /assets and stay indexable.
      // Never add favicon.ico, icon.png or apple-icon.png here: Google Search
      // needs to index the favicon file (Googlebot-Image) to show it next to
      // our results, and a noindex on it silently drops the icon from the SERP.
      { source: '/:path*/opengraph-image', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              [
                "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
                'https://va.vercel-scripts.com',
                'https://vercel.live',
                'https://www.googletagmanager.com',
                'https://www.google-analytics.com',
                'https://googleads.g.doubleclick.net',
                'https://www.googleadservices.com',
                'https://tagassistant.google.com',
                isDevelopment ? 'https://unpkg.com' : '',
              ].filter(Boolean).join(' '),
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https://www.google-analytics.com https://www.googletagmanager.com https://stats.g.doubleclick.net https://googleads.g.doubleclick.net https://www.googleadservices.com https://www.google.com https://www.google.com.br",
              "font-src 'self' data: https://fonts.gstatic.com",
              [
                "connect-src 'self'",
                'https://vitals.vercel-insights.com',
                'https://www.google-analytics.com',
                'https://www.googletagmanager.com',
                'https://region1.google-analytics.com',
                'https://analytics.google.com',
                'https://stats.g.doubleclick.net',
                'https://ad.doubleclick.net',
                'https://googleads.g.doubleclick.net',
                'https://www.googleadservices.com',
                'https://www.google.com',
                // The dev-only react-grab inspector checks its own version on
                // load; without this it logs a CSP violation on every page.
                isDevelopment ? 'https://www.react-grab.com' : '',
              ].filter(Boolean).join(' '),
              "frame-src 'self' https://www.googletagmanager.com https://www.google.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
              'upgrade-insecure-requests',
            ].join('; '),
          },
        ],
      },
    ]
  },
}

export default nextConfig
