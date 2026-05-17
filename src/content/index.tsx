import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { detectCreator } from './platforms'
import { TipPill } from './components/TipPill'
import { TipPanel } from './components/TipPanel'
import type { CreatorInfo } from '../utils/types'
import contentStyles from './content.css?inline'

let mounted = false

function App({ creator }: { creator: CreatorInfo }) {
  const [panelOpen, setPanelOpen] = useState(false)

  return (
    <>
      {!panelOpen && <TipPill creator={creator} onClick={() => setPanelOpen(true)} />}
      {panelOpen && <TipPanel creator={creator} onClose={() => setPanelOpen(false)} />}
    </>
  )
}

function mount(creator: CreatorInfo) {
  if (mounted) return
  mounted = true

  // Inject bridge script into page MAIN world so it can access window.phantom
  const bridgeScript = document.createElement('script')
  bridgeScript.type = 'module'
  // Path resolved at build time — bridge.ts compiles to bridge.js at dist root
  bridgeScript.src = chrome.runtime.getURL('bridge.js')
  document.documentElement.appendChild(bridgeScript)

  // Create Shadow DOM host to isolate our styles from the page
  const host = document.createElement('div')
  host.id = '__tip_extension__'
  host.style.cssText = 'position: fixed; z-index: 2147483647; top: 0; left: 0; pointer-events: none;'
  document.documentElement.appendChild(host)

  const shadow = host.attachShadow({ mode: 'open' })

  // Inject Tailwind CSS into Shadow DOM
  const style = document.createElement('style')
  style.textContent = contentStyles
  shadow.appendChild(style)

  // React mount point inside Shadow DOM — enable pointer events
  const root = document.createElement('div')
  root.style.pointerEvents = 'auto'
  shadow.appendChild(root)

  createRoot(root).render(<App creator={creator} />)
}

function tryMount() {
  const creator = detectCreator()
  if (creator) mount(creator)
}

// Initial attempt
tryMount()

// YouTube and Spotify are SPAs — re-check on URL changes
let lastUrl = location.href
const observer = new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href
    // Small delay to let SPA render the new page content
    setTimeout(() => {
      if (!mounted) tryMount()
    }, 1500)
  }
})
observer.observe(document, { subtree: true, childList: true })

// Also re-check after initial page load settles (for slow DOM)
if (document.readyState !== 'complete') {
  window.addEventListener('load', () => {
    if (!mounted) setTimeout(tryMount, 500)
  })
}
