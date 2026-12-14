import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ }) })
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
