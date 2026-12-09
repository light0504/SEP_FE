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

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
