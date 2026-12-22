import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { CrmApp } from './App'
import '../styles/global.css'
import './crm.css'

createRoot(document.getElementById('crm-root')!).render(<StrictMode><HashRouter><CrmApp /></HashRouter></StrictMode>)
