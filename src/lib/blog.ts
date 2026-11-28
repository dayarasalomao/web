import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'

export enum TargetAudience {
  PATIENTS = 'patients',
  REFERRING_DOCTORS = 'referring-doctors',
  GENERAL_PUBLIC = 'general-public',
}

export enum ContentIntent {
  AWARENESS = 'awareness',
  CONSIDERATION = 'consideration',
  DECISION = 'decision',
}

const TARGET_AUDIENCE_LABELS: Record<TargetAudience, string> = {
  [TargetAudience.PATIENTS]: 'Pacientes',
  [TargetAudience.REFERRING_DOCTORS]: 'Médicos',
  [TargetAudience.GENERAL_PUBLIC]: 'Público geral',
}

const CONTENT_INTENT_LABELS: Record<ContentIntent, string> = {
  [ContentIntent.AWARENESS]: 'Conscientização',
  [ContentIntent.CONSIDERATION]: 'Consideração',
  [ContentIntent.DECISION]: 'Decisão',
}

export function getTargetAudienceLabel(audience: TargetAudience): string {
  return TARGET_AUDIENCE_LABELS[audience] ?? String(audience)
}

export function getContentIntentLabel(intent: ContentIntent): string {
  return CONTENT_INTENT_LABELS[intent] ?? String(intent)
}

export interface FAQItem {
  question: string
  answer: string
}

export interface BlogCardImage {
  src: string
  alt: string
  caption?: string
  width?: number
  height?: number
}

export interface MedicalSource {
  title: string
  organization: string
  url: string
  publishedAt?: string
  accessedAt: string
}

export interface BlogPostMeta {
  title: string
  seoTitle?: string
  metaDescription: string
  socialDescription?: string
  slug: string
  publishDate: string
  lastModified: string
  primaryKeyword: string
  secondaryKeywords: string[]
  targetAudience: TargetAudience
  intent: ContentIntent
  featured?: boolean
  order?: number
  faqs?: FAQItem[]
  relatedPosts?: string[]
  disclaimer?: string
  image?: BlogCardImage
  coverImage?: BlogCardImage
  sources?: MedicalSource[]
}

export interface BlogPost extends BlogPostMeta {
  content: string
  excerpt: string
  readingTime: number
  cardImage?: BlogCardImage
}

const postsDirectory = path.join(process.cwd(), 'content/posts')

const REQUIRED_FIELDS: (keyof BlogPostMeta)[] = [
  'title',
  'metaDescription',
  'slug',
  'publishDate',
  'lastModified',
  'primaryKeyword',
  'secondaryKeywords',
  'targetAudience',
  'intent',
]

const DATE_FALLBACK = new Date().toISOString().slice(0, 10)

/** Publication calendar of the site: posts go live at midnight in Brasília. */
export const SITE_TIME_ZONE = 'America/Sao_Paulo'

export interface PostQueryOptions {
  /** Include posts whose `publishDate` is still in the future. */
  includeScheduled?: boolean
  /** `YYYY-MM-DD` to evaluate against; defaults to today in SITE_TIME_ZONE. */
  today?: string
}

/** Today's date (`YYYY-MM-DD`) on the site's publication calendar. */
export function getSiteToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SITE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/**
 * A post with a future `publishDate` is scheduled: it stays out of every
 * listing, the sitemap and the Markdown views, and its URL returns 404 until
 * that date. Pages that list posts revalidate hourly, so it goes live on its
 * own without a redeploy.
 */
export function isPostPublished(
  post: Pick<BlogPost, 'publishDate'>,
  today: string = getSiteToday(),
): boolean {
  return post.publishDate <= today
}

function isVisible(post: BlogPost, options: PostQueryOptions): boolean {
  return options.includeScheduled === true || isPostPublished(post, options.today)
}

export function calculateReadingTime(content: string): number {
  const wordCount = content.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(wordCount / 200))
}

/**
 * Strip inline markdown so an excerpt reads as plain prose.
 *
 * Links matter most here: posts carry in-body links, and a hook containing
 * one used to surface raw `[texto](/url)` on cards and in JSON-LD.
 */
function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .trim()
}

export function extractItalicHook(content: string): string {
  const paragraphs = content.trim().split('\n\n')
  const firstParagraph =
    paragraphs.find((p) => {
      const trimmed = p.trim()
      return trimmed.length > 0 && !trimmed.startsWith('#')
    }) ?? ''

  const trimmedParagraph = firstParagraph.trim()

  const asteriskItalic = trimmedParagraph.match(/^\*(?!\*)([\s\S]+?)\*$/)
  if (asteriskItalic?.[1]) {
    return stripInlineMarkdown(asteriskItalic[1])
  }

  const underscoreItalic = trimmedParagraph.match(/^_(?!_)([\s\S]+?)_$/)
  if (underscoreItalic?.[1]) {
    return stripInlineMarkdown(underscoreItalic[1])
  }

  return stripInlineMarkdown(trimmedParagraph)
}

export function extractFirstImage(content: string): BlogCardImage | undefined {
  const markdownImageRegex = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/m
  const match = content.match(markdownImageRegex)
  if (!match) return undefined

  const altText = match[1]?.trim() || 'Imagem do artigo'
  const src = match[2]?.trim().replace(/^<|>$/g, '')
  if (!src) return undefined

  return { src, alt: altText }
}

function parsePostFile(slug: string, fullPath: string): BlogPost | null {
  const fileContents = fs.readFileSync(fullPath, 'utf8')
  const { data, content } = matter(fileContents)

  for (const field of REQUIRED_FIELDS) {
    if (data[field] === undefined || data[field] === null || data[field] === '') {
      throw new Error(`Post "${slug}" is missing required frontmatter field: ${String(field)}`)
    }
  }

  if (data.slug && data.slug !== slug) {
    console.warn(
      `Post "${slug}": frontmatter slug "${data.slug}" does not match filename. Using filename as source of truth.`,
    )
  }

  const normalizedPublishDate = normalizeDate(data.publishDate, slug, 'publishDate')
  const normalizedLastModified = normalizeDate(data.lastModified, slug, 'lastModified')
  const readingTime = calculateReadingTime(content)
  const excerpt = extractItalicHook(content)
  const image = normalizeEditorialImage(data.image, slug)
  const coverImage = normalizeEditorialImage(data.coverImage, slug, 'coverImage')
  const sources = normalizeMedicalSources(data.sources, slug)
  const cardImage = coverImage ?? image ?? extractFirstImage(content)

  return {
    ...(data as BlogPostMeta),
    slug,
    publishDate: normalizedPublishDate,
    lastModified: normalizedLastModified,
    content,
    excerpt,
    readingTime,
    image,
    coverImage,
    sources,
    cardImage,
  }
}

function normalizeEditorialImage(value: unknown, slug: string, field = 'image'): BlogCardImage | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Post "${slug}" has invalid ${field} frontmatter.`)
  }

  const image = value as Record<string, unknown>
  const src = typeof image.src === 'string' ? image.src.trim() : ''
  const alt = typeof image.alt === 'string' ? image.alt.trim() : ''
  const caption = typeof image.caption === 'string' ? image.caption.trim() : undefined
  const width = typeof image.width === 'number' ? image.width : Number(image.width)
  const height = typeof image.height === 'number' ? image.height : Number(image.height)

  if (!src || !alt || !Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error(
      `Post "${slug}" ${field} requires src, alt, and positive integer width/height.`,
    )
  }

  return { src, alt, ...(caption ? { caption } : {}), width, height }
}

function normalizeMedicalSources(value: unknown, slug: string): MedicalSource[] | undefined {
  if (value === undefined || value === null) return undefined
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Post "${slug}" sources must be a non-empty list.`)
  }

  return value.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`Post "${slug}" source ${index + 1} must be an object.`)
    }

    const source = entry as Record<string, unknown>
    const title = typeof source.title === 'string' ? source.title.trim() : ''
    const organization =
      typeof source.organization === 'string' ? source.organization.trim() : ''
    const url = typeof source.url === 'string' ? source.url.trim() : ''
    const publishedAt = normalizeOptionalDate(source.publishedAt, slug, index)
    const accessedAt = normalizeRequiredDate(source.accessedAt, slug, index, 'accessedAt')

    if (!title || !organization || !/^https:\/\//.test(url)) {
      throw new Error(
        `Post "${slug}" source ${index + 1} requires title, organization, and an HTTPS URL.`,
      )
    }

    return {
      title,
      organization,
      url,
      ...(publishedAt ? { publishedAt } : {}),
      accessedAt,
    }
  })
}

function normalizeOptionalDate(value: unknown, slug: string, sourceIndex: number): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  return normalizeRequiredDate(value, slug, sourceIndex, 'publishedAt')
}

function normalizeRequiredDate(
  value: unknown,
  slug: string,
  sourceIndex: number,
  field: 'publishedAt' | 'accessedAt',
): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }

  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(
      `Post "${slug}" source ${sourceIndex + 1} has invalid ${field}; use YYYY-MM-DD.`,
    )
  }

  const parsed = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`Post "${slug}" source ${sourceIndex + 1} has invalid ${field}.`)
  }

  return value
}

function normalizeDate(value: unknown, slug: string, field: 'publishDate' | 'lastModified'): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }

  if (typeof value !== 'string') {
    console.warn(`Post "${slug}" has invalid ${field}. Falling back to ${DATE_FALLBACK}.`)
    return DATE_FALLBACK
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    console.warn(`Post "${slug}" has malformed ${field} "${value}". Falling back to ${DATE_FALLBACK}.`)
    return DATE_FALLBACK
  }

  // Canonicalize loose-but-parsable frontmatter (`2026-8-5`, `March 24, 2026`)
  // so downstream metadata and JSON-LD always get a `YYYY-MM-DD` value.
  return parsed.toISOString().slice(0, 10)
}

export function getPostBySlug(slug: string, options: PostQueryOptions = {}): BlogPost | null {
  const fullPath = path.join(postsDirectory, `${slug}.md`)
  if (!fs.existsSync(fullPath)) return null
  const post = parsePostFile(slug, fullPath)
  return post && isVisible(post, options) ? post : null
}

export function getAllPosts(options: PostQueryOptions = {}): BlogPost[] {
  if (!fs.existsSync(postsDirectory)) return []

  const fileNames = fs.readdirSync(postsDirectory).filter((name) => name.endsWith('.md'))
  const posts: BlogPost[] = []

  for (const fileName of fileNames) {
    const slug = fileName.replace(/\.md$/, '')
    try {
      const post = parsePostFile(slug, path.join(postsDirectory, fileName))
      if (post && isVisible(post, options)) posts.push(post)
    } catch (error) {
      console.error(`Skipping invalid post "${slug}":`, error)
    }
  }

  return posts.sort((a, b) => {
    if (a.publishDate !== b.publishDate) {
      return a.publishDate < b.publishDate ? 1 : -1
    }

    if (a.order !== undefined && b.order !== undefined) return a.order - b.order
    if (a.order !== undefined) return -1
    if (b.order !== undefined) return 1
    return a.slug.localeCompare(b.slug)
  })
}

export function getPostHref(slug?: string | null): string | null {
  if (!slug) return null
  return getPostBySlug(slug) ? `/blog/${slug}` : null
}

export function getRelatedPosts(post: BlogPost, limit = 4): BlogPost[] {
  if (!post.relatedPosts?.length || limit <= 0) return []

  return post.relatedPosts
    .filter((slug) => slug !== post.slug)
    .map((slug) => getPostBySlug(slug))
    .filter((candidate): candidate is BlogPost => candidate !== null)
    .slice(0, limit)
}

/** Slugs of published posts; scheduled ones render on demand once their date arrives. */
export function getAllPostSlugs(options: PostQueryOptions = {}): string[] {
  return getAllPosts(options).map((post) => post.slug)
}
