/**
 * 本机静态文件服务，零依赖。
 *
 * 用途：解压后直接用浏览器打开 dist/index.html 会被浏览器的 CORS 策略拦成白屏，
 *      起一个本地 http 服务就能正常使用。
 *
 * 用法：node scripts/serve.mjs        默认 http://localhost:5178
 *      PORT=8080 node scripts/serve.mjs
 *
 * 这个服务只读 dist/ 目录，不发任何外部请求，也不记录访问日志。
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'

const DIST = resolve(process.cwd(), 'dist')
const PORT = Number(process.env.PORT ?? 5178)
const HOST = '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.md': 'text/markdown; charset=utf-8',
}

if (!existsSync(DIST)) {
  console.error('找不到 dist/。先在项目根目录执行：npm ci && npm run build')
  process.exit(1)
}

async function send(res, filePath) {
  const body = await readFile(filePath)
  res.writeHead(200, {
    'Content-Type': MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}

const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
    const target = resolve(join(DIST, urlPath === '/' ? 'index.html' : urlPath))

    // 目录穿越防护：解析后的路径必须仍在 dist/ 内
    if (target !== DIST && !target.startsWith(DIST + sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('403')
      return
    }

    try {
      const info = await stat(target)
      if (info.isFile()) {
        await send(res, target)
        return
      }
    } catch {
      // 落到下面的 SPA 兜底
    }

    await send(res, join(DIST, 'index.html'))
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('500')
  }
})

server.listen(PORT, HOST, () => {
  console.log('已启动：http://localhost:' + PORT + '/')
  console.log('按 Ctrl+C 结束。这个服务只读 dist/，不发任何外部请求。')
})
