import type { JSX } from 'react'
import { Link } from 'react-router-dom'

import { MillingWorksLogo } from '../../brand/MillingWorksLogo'

export function SiteFooter(): JSX.Element {
  return (
    <footer className="site-footer">
      <div className="shell site-footer__inner">
        <div className="site-footer__brand-only">
          <Link aria-label="Milling Works home" to="/">
            <MillingWorksLogo decorative inverse />
          </Link>
        </div>
        <small>
          Developed and Managed by{' '}
          <a href="https://www.bracketdex.com/" target="_blank" rel="noreferrer">
            Bracketdex
          </a>
        </small>
      </div>
    </footer>
  )
}
