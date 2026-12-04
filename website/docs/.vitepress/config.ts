import { defineConfig, type HeadConfig } from 'vitepress'
import {
  SITE_URL,
  SITE_TITLE,
  SITE_DESCRIPTION,
  GITHUB_REPO_URL,
} from './theme/site-config'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'OpenAuthCert Initiative',
      url: SITE_URL,
      logo: `${SITE_URL}/icon-512.png`,
      sameAs: [GITHUB_REPO_URL],
    },
    {
      '@type': 'WebSite',
      name: SITE_TITLE,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
    },
  ],
}

const head: HeadConfig[] = [
  ['link', { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }],
  ['link', { rel: 'icon', href: '/favicon.ico', sizes: '32x32' }],
  ['link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }],
  ['link', { rel: 'manifest', href: '/site.webmanifest' }],
  ['meta', { name: 'theme-color', content: '#4F46E5' }],
  ['meta', { property: 'og:site_name', content: SITE_TITLE }],
  ['meta', { property: 'og:type', content: 'website' }],
  ['meta', { property: 'og:image', content: `${SITE_URL}/og-image.png` }],
  ['meta', { property: 'og:image:width', content: '1200' }],
  ['meta', { property: 'og:image:height', content: '630' }],
  ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ['meta', { name: 'twitter:image', content: `${SITE_URL}/og-image.png` }],
  ['script', { type: 'application/ld+json' }, JSON.stringify(jsonLd)],
]

/** Clean route for a page file: index.md -> '', registry.md -> 'registry'. */
function routeOf(relativePath: string): string {
  return relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
}

export default defineConfig({
  lang: 'en-US',
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  cleanUrls: true,
  head,

  // Per-page canonical + og tags (v1 pointed every page's canonical at the
  // homepage; this computes the real URL for each page).
  transformPageData(pageData) {
    const route = routeOf(pageData.relativePath)
    const url = route ? `${SITE_URL}/${route}` : `${SITE_URL}/`
    const title = pageData.frontmatter.title
      ? `${pageData.frontmatter.title} | ${SITE_TITLE}`
      : SITE_TITLE
    pageData.frontmatter.head ??= []
    pageData.frontmatter.head.push(
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', {
        property: 'og:description',
        content: String(pageData.frontmatter.description ?? SITE_DESCRIPTION),
      }],
    )
  },

  themeConfig: {
    logo: '/favicon.svg',
    nav: [
      { text: 'Overview', link: '/' },
      { text: 'Registry', link: '/registry' },
      { text: 'Verify', link: '/verify' },
      { text: 'Spec', link: '/spec' },
      { text: 'Apply', link: '/apply' },
      { text: 'FAQ', link: '/faq' },
      { text: 'Contact', link: '/contact' },
    ],
    sidebar: {
      '/': [
        {
          text: 'Program',
          items: [
            { text: 'Overview', link: '/' },
            { text: 'Governance', link: '/governance' },
            { text: 'Trust model', link: '/trust' },
            { text: 'FAQ', link: '/faq' },
          ],
        },
        {
          text: 'Badges',
          items: [
            { text: 'Badge registry', link: '/registry' },
            { text: 'Verify a badge', link: '/verify' },
            { text: 'Specification', link: '/spec' },
            { text: 'Apply for certification', link: '/apply' },
          ],
        },
        {
          text: 'Legal',
          items: [
            { text: 'Privacy', link: '/privacy' },
            { text: 'Contact', link: '/contact' },
          ],
        },
      ],
    },
    socialLinks: [{ icon: 'github', link: GITHUB_REPO_URL }],
    search: { provider: 'local' },
    outline: { level: [2, 3] },
  },

  sitemap: { hostname: SITE_URL },

  // Generated static assets are real files at build time but unknown to the
  // dead-link checker when referenced from markdown links.
  ignoreDeadLinks: [/^\/public_key\.pem$/, /^\/schema\/badge\//, /^\/embed\.js$/],
})
