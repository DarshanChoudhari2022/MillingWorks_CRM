import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { App } from './app/App'

export { publicPages, siteUrl } from './content/routeMetadata'
export { renderPageHead } from './components/seo/RouteMetadata'

export function renderPage(path: string): string {
  return renderToString(
    <StaticRouter location={path}>
      <App />
    </StaticRouter>,
  )
}
