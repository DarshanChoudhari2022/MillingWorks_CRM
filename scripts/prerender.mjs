import { readFile, writeFile } from 'node:fs/promises'
import { publicPages, renderPage, renderPageHead, siteUrl } from '../node_modules/.cache/milling-works/prerender.js'

const template = await readFile('dist/index.html', 'utf8')
const verificationToken = process.env.GOOGLE_SITE_VERIFICATION?.trim()
if (verificationToken && !/^[\w-]+$/.test(verificationToken)) {
  throw new Error('GOOGLE_SITE_VERIFICATION must contain only the Google verification token.')
}

const paths = Object.keys(publicPages)
for (const path of [...paths, '/404']) {
  const filename = path === '/' ? 'index.html' : path.slice(1) + '.html'
  const verification = verificationToken && path === '/'
    ? '\n    <meta name="google-site-verification" content="' + verificationToken + '" />'
    : ''
  const html = template
    .replace('<!--page-seo-->', () => renderPageHead(path) + verification)
    .replace('<div id="root"></div>', () => '<div id="root">' + renderPage(path) + '</div>')
  await writeFile('dist/' + filename, html)
}

const urls = paths.map((path) => '  <url><loc>' + siteUrl + path + '</loc></url>')
await writeFile('dist/sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls,
  '</urlset>',
  '',
].join('\n'))
await writeFile('dist/robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + siteUrl + '/sitemap.xml\n')
