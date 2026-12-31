import http from 'http'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { spawn } from 'child_process'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const dist = path.join(root, 'dist')
const bloodBin = process.env.BLOOD_WEBGIS_BIN || path.join(root, 'blood_webgis')
const port = Number(process.env.PORT || 8787)
const host = process.env.BLOOD_WEBGIS_HOST || '127.0.0.1'

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 5_000_000) reject(new Error('Request body is too large'))
    })
    req.on('end', () => resolve(body))
    req.on('error', reject)
  })
}

async function runBlood(spec) {
  const temp = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'blood-webgis-'))
  try {
    const input = path.join(temp, 'input.json')
    const output = path.join(temp, 'output')
    await fs.promises.writeFile(input, JSON.stringify(spec))
    await new Promise((resolve, reject) => {
      const child = spawn(bloodBin, [input, output], { stdio: ['ignore', 'pipe', 'pipe'] })
      let stderr = ''
      child.stderr.on('data', (chunk) => { stderr += chunk })
      child.on('error', reject)
      child.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(stderr.trim() || `Blood exited with code ${code}`))
      })
    })
    const [model, geojson, ifc, citygml] = await Promise.all([
      fs.promises.readFile(path.join(output, 'model.json'), 'utf8'),
      fs.promises.readFile(path.join(output, 'aoi.geojson'), 'utf8'),
      fs.promises.readFile(path.join(output, 'building.ifc'), 'utf8'),
      fs.promises.readFile(path.join(output, 'building.xml'), 'utf8'),
    ])
    return { model: JSON.parse(model), geojson: JSON.parse(geojson), ifc, citygml }
  } finally {
    await fs.promises.rm(temp, { recursive: true, force: true })
  }
}

async function proxyTile(res, kind, zText, xText, yText) {
  const z = Number(zText)
  const x = Number(xText)
  const y = Number(yText)
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 0 || z > 22 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) {
    sendJson(res, 400, { error: 'Invalid tile coordinates' })
    return
  }
  const base = kind === 'basemap'
    ? 'https://basemaps.cartocdn.com/light_all'
    : 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium'
  try {
    const response = await fetch(`${base}/${z}/${x}/${y}.png`, { signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error(`Upstream tile returned ${response.status}`)
    const body = Buffer.from(await response.arrayBuffer())
    res.writeHead(200, {
      'Content-Type': response.headers.get('content-type') || 'image/png',
      'Cache-Control': 'public, max-age=86400',
      'Content-Length': body.length,
    })
    res.end(body)
  } catch (error) {
    sendJson(res, 502, { error: `Tile fetch failed: ${error.message}` })
  }
}

function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : pathname
  const file = path.resolve(dist, `.${requested}`)
  if (!file.startsWith(dist)) {
    res.writeHead(403)
    res.end('Forbidden')
    return
  }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) {
      const fallback = path.join(dist, 'index.html')
      if (!path.extname(requested) && fs.existsSync(fallback)) {
        res.writeHead(200, { 'Content-Type': contentTypes['.html'] })
        fs.createReadStream(fallback).pipe(res)
      } else {
        res.writeHead(404)
        res.end('Not found')
      }
      return
    }
    res.writeHead(200, { 'Content-Type': contentTypes[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  if (url.pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, blood: bloodBin })
    return
  }
  if (url.pathname === '/api/generate' && req.method === 'POST') {
    try {
      const body = await readBody(req)
      const spec = JSON.parse(body)
      const result = await runBlood(spec)
      sendJson(res, 200, result)
    } catch (error) {
      sendJson(res, 500, { error: error.message })
    }
    return
  }
  const tile = url.pathname.match(/^\/api\/tiles\/(basemap|terrain)\/(\d+)\/(\d+)\/(\d+)\.png$/)
  if (tile && req.method === 'GET') {
    await proxyTile(res, tile[1], tile[2], tile[3], tile[4])
    return
  }
  if (url.pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Not found' })
    return
  }
  serveStatic(req, res, url.pathname)
})

server.listen(port, host, () => {
  const displayHost = host === '0.0.0.0' ? '127.0.0.1' : host
  console.log(`Blood Web GIS listening on http://${displayHost}:${port} (bound to ${host})`)
})
