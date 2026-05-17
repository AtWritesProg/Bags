// This config is used only for `vite dev` on the popup.
// The full extension build runs via: node scripts/build.mjs
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  root: resolve(__dirname, 'src/popup'),
  build: {
    outDir: '../../dist/popup',
  },
})
