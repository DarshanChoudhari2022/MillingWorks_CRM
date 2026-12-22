import { Capacitor } from '@capacitor/core'
import { useState } from 'react'
import { Modal } from './ui'

export function InstallApp() {
  const [open, setOpen] = useState(false)
  const installed = window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (Capacitor.isNativePlatform() || installed) return null
  return <>
    <button className="crm-button crm-button--secondary" type="button" onClick={() => setOpen(true)}>Install app</button>
    {open && <Modal title="Install Milling Works CRM" close={() => setOpen(false)}>
      <p>On iPhone or iPad, open this website in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.</p>
      <p>On Android, use Install app in Chrome’s menu. On a computer, use the install icon in your browser’s address bar.</p>
    </Modal>}
  </>
}
