// Generates PNG icons for the extension.
// Run: node scripts/generate-icons.mjs
// Requires canvas package with native build: npm install canvas
// Falls back to placeholder PNGs if canvas is unavailable.

import { writeFileSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '../public/icons')
mkdirSync(outDir, { recursive: true })

let createCanvas
try {
  const mod = await import('canvas')
  createCanvas = mod.createCanvas
  // Quick test
  createCanvas(1, 1)
} catch {
  createCanvas = null
}

if (createCanvas) {
  for (const size of [16, 48, 128]) {
    const canvas = createCanvas(size, size)
    const ctx = canvas.getContext('2d')
    const r = size * 0.2
    ctx.beginPath()
    ctx.moveTo(r, 0); ctx.lineTo(size - r, 0)
    ctx.arcTo(size, 0, size, r, r); ctx.lineTo(size, size - r)
    ctx.arcTo(size, size, size - r, size, r); ctx.lineTo(r, size)
    ctx.arcTo(0, size, 0, size - r, r); ctx.lineTo(0, r)
    ctx.arcTo(0, 0, r, 0, r); ctx.closePath()
    const grad = ctx.createLinearGradient(0, 0, size, size)
    grad.addColorStop(0, '#7c3aed')
    grad.addColorStop(1, '#4f46e5')
    ctx.fillStyle = grad
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.font = `bold ${Math.floor(size * 0.55)}px Arial`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('T', size / 2, size / 2 + size * 0.02)
    writeFileSync(join(outDir, `icon${size}.png`), canvas.toBuffer('image/png'))
    console.log(`✓ icon${size}.png`)
  }
} else {
  // Minimal 1x1 purple PNG placeholder
  const placeholder = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  )
  for (const size of [16, 48, 128]) {
    writeFileSync(join(outDir, `icon${size}.png`), placeholder)
    console.log(`✓ icon${size}.png (placeholder — replace before submission)`)
  }
  console.log('\nTo generate proper icons: npm install canvas (needs build tools)')
}
