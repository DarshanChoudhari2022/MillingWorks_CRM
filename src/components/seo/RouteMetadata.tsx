import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getPageSeo } from '../../content/routeMetadata'

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

export function renderPageHead(pathname: string): string {
  const { title, tags, canonical, schema } = getPageSeo(pathname)
  return [
    `<title data-page-seo>${escapeHtml(title)}</title>`,
    ...Object.entries(tags).map(([attribute, content]) =>
      `<meta data-page-seo ${attribute} content="${escapeHtml(content)}" />`),
    canonical && `<link data-page-seo rel="canonical" href="${escapeHtml(canonical)}" />`,
    schema && `<script data-page-seo type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\u005cu003c')}</script>`,
  ].filter(Boolean).join('\n    ')
}

export function RouteMetadata(): null {
  const { pathname } = useLocation()

  useEffect(() => {
    const template = document.createElement('template')
    template.innerHTML = renderPageHead(pathname)
    document.head.querySelectorAll('[data-page-seo]').forEach((element) => element.remove())
    document.head.append(template.content)
  }, [pathname])

  return null
}
