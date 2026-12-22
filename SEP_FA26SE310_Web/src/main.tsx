import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import logo from './assets/logo.png'
import './style.css'
import './styles/brand.css'
import './styles/typography.css'

const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.createElement('link')
favicon.rel = 'icon'
favicon.href = logo
document.head.appendChild(favicon)

const LocalPage = import.meta.env.DEV
  ? location.pathname === '/local/route-import'
    ? React.lazy(() => import('./pages/RouteImportPage'))
    : location.pathname === '/local/tracking-preview'
      ? React.lazy(() => import('./pages/TrackingPreviewPage'))
      : null
  : null;

createRoot(document.getElementById('root')!).render(<React.StrictMode>{LocalPage
  ? <React.Suspense fallback={<p>Đang tải…</p>}><LocalPage/></React.Suspense>
  : <App/>}</React.StrictMode>)
