// Manual extension build — runs four Vite builds and assembles dist/.
// Usage: node scripts/build.mjs          (one-shot)
//        node scripts/build.mjs --watch  (rebuild on file change)
// Replaces @crxjs/vite-plugin (incompatible with Node 18).
//
// Outputs:
//   dist/popup.html + assets/   ← popup web app
//   dist/background.js          ← background service worker (ES module)
//   dist/content.js             ← content script (IIFE, self-contained)
//   dist/bridge.js              ← bridge (ES module, in web_accessible_resources)
//   dist/manifest.json          ← manifest with corrected paths
//   dist/icons/                 ← copied from public/icons/

import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { copyFileSync, cpSync, mkdirSync, writeFileSync, readFileSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const dist = resolve(root, 'dist')

mkdirSync(dist, { recursive: true })

console.log('\n1/4  Building popup…')
await build({
  root,
  configFile: false,
  plugins: [react()],
  css: { postcss: resolve(root, 'postcss.config.js') },
  build: {
    outDir: dist,
    emptyOutDir: true,
    rollupOptions: {
      input: { popup: resolve(root, 'src/popup/index.html') },
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
})

console.log('\n2/4  Building background service worker…')
await build({
  root,
  configFile: false,
  plugins: [react()],
  build: {
    outDir: dist,
    emptyOutDir: false,
    lib: {
      entry: resolve(root, 'src/background/index.ts'),
      formats: ['es'],
      fileName: () => 'background.js',
    },
    rollupOptions: {
      external: [],
    },
  },
})

console.log('\n3/4  Building content script (IIFE)…')
await build({
  root,
  configFile: false,
  plugins: [react()],
  css: { postcss: resolve(root, 'postcss.config.js') },
  build: {
    outDir: dist,
    emptyOutDir: false,
    lib: {
      entry: resolve(root, 'src/content/index.tsx'),
      formats: ['iife'],
      name: '__TIP__',
      fileName: () => 'content.js',
    },
    rollupOptions: {
      external: [],
      output: {
        inlineDynamicImports: true,
      },
    },
  },
})

console.log('\n4/4  Building bridge (ES module, page world)…')
await build({
  root,
  configFile: false,
  plugins: [],
  build: {
    outDir: dist,
    emptyOutDir: false,
    lib: {
      entry: resolve(root, 'src/content/bridge.ts'),
      formats: ['es'],
      fileName: () => 'bridge.js',
    },
    rollupOptions: {
      external: ['@solana/web3.js'],
    },
  },
})

// Move popup HTML from dist/src/popup/index.html → dist/popup.html
// (asset paths already use /assets/... which resolves correctly in extension context)
const popupSrc = resolve(dist, 'src/popup/index.html')
const popupDest = resolve(dist, 'popup.html')
import { renameSync, rmSync } from 'fs'
try {
  renameSync(popupSrc, popupDest)
  rmSync(resolve(dist, 'src'), { recursive: true, force: true })
} catch (err) {
  console.warn('  ⚠ Could not move popup.html:', err.message)
}

// Copy icons
console.log('\nCopying icons and manifest…')
mkdirSync(resolve(dist, 'icons'), { recursive: true })
for (const size of [16, 48, 128]) {
  const src = resolve(root, `public/icons/icon${size}.png`)
  try {
    copyFileSync(src, resolve(dist, `icons/icon${size}.png`))
  } catch {
    console.warn(`  ⚠ icon${size}.png not found — run npm run icons first`)
  }
}

// Write manifest with corrected paths (content script path matches our output)
const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'))
manifest.background.service_worker = 'background.js'
manifest.content_scripts[0].js = ['content.js']
manifest.web_accessible_resources[0].resources = ['bridge.js', 'assets/*']
// Fix popup path: popup is now at dist/popup.html
manifest.action.default_popup = 'popup.html'

writeFileSync(resolve(dist, 'manifest.json'), JSON.stringify(manifest, null, 2))

console.log('\n✓ Build complete → dist/')

// --watch mode: re-run on source changes
if (process.argv.includes('--watch')) {
  const { watch } = await import('chokidar')
  console.log('\nWatching src/ for changes… (Ctrl+C to stop)')
  const watcher = watch(resolve(root, 'src'), { ignoreInitial: true })
  let pending = false
  watcher.on('all', async () => {
    if (pending) return
    pending = true
    setTimeout(async () => {
      console.log('\n[watch] Rebuilding…')
      // Re-run this script
      const { execSync } = await import('child_process')
      try { execSync('node scripts/build.mjs', { cwd: root, stdio: 'inherit' }) } catch {}
      pending = false
    }, 300)
  })
}
