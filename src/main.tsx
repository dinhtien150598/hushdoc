import './lib/polyfills'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`
    navigator.serviceWorker
      .register(swUrl, { scope: import.meta.env.BASE_URL })
      .then((registration) => {
        if (registration.active) {
          window.dispatchEvent(new CustomEvent('hushdoc-offline-ready'))
          return
        }
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'activated') {
              window.dispatchEvent(new CustomEvent('hushdoc-offline-ready'))
            }
          })
        })
      })
      .catch(() => {
        // Offline caching is a progressive enhancement; ignore registration failures
      })
  })
}
