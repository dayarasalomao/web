import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { getAllPostSlugs, getAllPosts, getPostBySlug, getSiteToday, isPostPublished } from '../../src/lib/blog.ts'
import { runSeoContentAudit } from '../../src/lib/seo-audit.ts'

// The four November posts went live on 2026-11-27. Evaluating the calendar
// one day earlier turns them into scheduled posts without fixture files.
const NOVEMBER_POSTS = [
  'cisto-pilonidal-laser-recuperacao',
  'fistula-anal-fecha-sozinha',
  'hemorroida-nao-melhora-quando-operar',
  'verruga-anal-volta-depois-laser-co2',
]
const DAY_BEFORE = '2026-11-26'

describe('scheduled posts', () => {
  it('reads today on the Brasília calendar, not UTC', () => {
    // 02:30 UTC on the 28th is still 23:30 on the 27th in Brasília.
    assert.equal(getSiteToday(new Date('2026-11-28T02:30:00Z')), '2026-11-27')
    assert.equal(getSiteToday(new Date('2026-11-28T03:00:00Z')), '2026-11-28')
  })

  it('publishes a post on its publishDate, not before', () => {
    assert.equal(isPostPublished({ publishDate: '2026-12-03' }, '2026-12-02'), false)
    assert.equal(isPostPublished({ publishDate: '2026-12-03' }, '2026-12-03'), true)
  })

  it('keeps scheduled posts out of listings, slugs and lookups', () => {
    const visible = getAllPosts({ today: DAY_BEFORE }).map((post) => post.slug)
    const slugs = getAllPostSlugs({ today: DAY_BEFORE })
    for (const slug of NOVEMBER_POSTS) {
      assert.ok(!visible.includes(slug), slug)
      assert.ok(!slugs.includes(slug), slug)
      assert.equal(getPostBySlug(slug, { today: DAY_BEFORE }), null)
      assert.ok(getPostBySlug(slug, { today: DAY_BEFORE, includeScheduled: true }))
    }
    assert.equal(getAllPosts({ includeScheduled: true }).length, getAllPosts({ today: DAY_BEFORE }).length + NOVEMBER_POSTS.length)
  })

  it('shows every current post today', () => {
    for (const slug of NOVEMBER_POSTS) assert.ok(getPostBySlug(slug), slug)
  })

  it('fails the audit when a live post links to one that is not live yet', () => {
    const issues = runSeoContentAudit(DAY_BEFORE).filter((issue) => issue.code === 'scheduled-internal-link')
    assert.ok(issues.length > 0)
    assert.ok(issues.every((issue) => NOVEMBER_POSTS.some((slug) => issue.message.includes(`/blog/${slug}`))))
    assert.deepEqual(runSeoContentAudit().filter((issue) => issue.severity === 'error'), [])
  })
})
