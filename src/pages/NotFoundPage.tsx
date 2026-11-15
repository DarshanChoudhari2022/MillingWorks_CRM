import type { JSX } from 'react'
import { Link } from 'react-router-dom'

export function NotFoundPage(): JSX.Element {
  return (
    <div className="placeholder-page">
      <h1>Page not found</h1>
      <p>The page may have moved. Visit the homepage, browse our dental lab services or get in touch.</p>
      <nav aria-label="Missing page navigation">
        <Link to="/">Back to home</Link> ·{' '}
        <Link to="/full-service-dental-lab">Dental lab services</Link> ·{' '}
        <Link to="/contact">Contact Milling Works</Link>
      </nav>
    </div>
  )
}
