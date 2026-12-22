import { CaretRight, MagnifyingGlass, X } from '@phosphor-icons/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { initials } from './model'

export function Avatar({ name, hue = 0 }: { name: string; hue?: number }) {
  return <span aria-hidden="true" className={`crm-avatar crm-avatar--${hue % 4}`}>{initials(name)}</span>
}

export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`crm-tag crm-tag--${tone}`}>{children}</span>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="crm-empty"><strong>{title}</strong>{children && <p>{children}</p>}</div>
}

export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="crm-page-heading"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}

export function PanelHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="crm-panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>
}

export function Search({ value, change, label }: { value: string; change: (value: string) => void; label: string }) {
  return <label className="crm-search"><MagnifyingGlass size={19} aria-hidden="true" /><input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => change(event.target.value)} /></label>
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return <dialog className="crm-dialog" ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); close() }}>
    <div className="crm-dialog-inner">
      <div className="crm-dialog-heading"><h2 id={titleId}>{title}</h2><button className="crm-icon-button" type="button" aria-label="Close" onClick={close}><X size={21} /></button></div>
      {children}
    </div>
  </dialog>
}

export function RowArrow({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="crm-icon-button crm-row-arrow" aria-label={label} onClick={onClick}><CaretRight size={17} /></button>
}
