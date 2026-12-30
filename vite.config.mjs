import { defineConfig } from 'vite'
import { buildSync } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const maplibreWorker = path.join(root, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs')
const workerBundle = path.join(root, 'node_modules/.cache/blood-webgis/maplibre-gl-worker.cjs')

fs.mkdirSync(path.dirname(workerBundle), { recursive: true })
buildSync({
  entryPoints: [maplibreWorker],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  outfile: workerBundle,
  logLevel: 'silent',
})

export default defineConfig({
  root: 'web',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
  plugins: [
    {
      name: 'maplibre-worker',
      configureServer(server) {
        server.middlewares.use('/maplibre-gl-worker.cjs', (req, res) => {
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
          fs.createReadStream(workerBundle).pipe(res)
        })
      },
      closeBundle() {
        fs.copyFileSync(workerBundle, path.join(root, 'dist/maplibre-gl-worker.cjs'))
      },
    },
  ],
})
