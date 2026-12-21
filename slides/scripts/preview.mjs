import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

export const pages = process.argv.includes('--pages')
export const output = pages ? 'dist-pages' : 'dist'
const prefix = pages ? '/agent-decision-lab/' : '/'
const root = fileURLToPath(new URL('../' + output + '/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
}
export function serve(port = 0) {
  return new Promise((ok, fail) => {
    const server = createServer(async (req, res) => {
      try {
        const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
        if (!path.startsWith(prefix)) throw Error()
        const name = resolve(root, path.slice(prefix.length) || 'index.html')
        const ext = extname(name)
        if (!name.startsWith(resolve(root) + sep) || !(ext in types)) throw Error()
        let body = await readFile(name)
        if (/gzip/.test(req.headers['accept-encoding']) && /\.(js|css|html|svg|json)$/.test(name)) {
          body = gzipSync(body)
          res.setHeader('Content-Encoding', 'gzip')
        }
        res.setHeader('Content-Length', body.length)
        res.writeHead(200, { 'Content-Type': types[ext] })
        res.end(body)
      } catch {
        res.writeHead(404)
        res.end()
      }
    })
    server.once('error', fail)
    server.listen(port, 'localhost', () =>
      ok({ server, url: 'http://localhost:' + server.address().port + prefix }),
    )
  })
}
if (import.meta.main) {
  const { url } = await serve(Number(process.env.PORT || 3030))
  console.log('Agent Decision Lab · ' + url + '  (Ctrl+C to stop)')
}
