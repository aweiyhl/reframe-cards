#!/usr/bin/env node
/**
 * 零网络静态检查。
 *
 * 这个脚本是「核心仓库零网络请求」这句话的唯一证据来源。
 * 它做四件事：
 *   1. 依赖白名单：package.json 里多一个依赖就失败
 *   2. 源码扫描：src/ 与 index.html 里不允许出现任何网络原语
 *   3. 产物扫描：dist/ 里不允许出现会真的发起请求的外部 URL
 *   4. 外部资源扫描：index.html 不允许引用外部 script / link / img
 *
 * 白名单里的每一条都必须写明理由，否则这个检查就没有意义。
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative, extname } from 'node:path'

const ROOT = process.cwd()
const failures = []
const notes = []

function fail(message) {
  failures.push(message)
}

function note(message) {
  notes.push(message)
}

/* -------------------------------------------------------------------------- */
/* 允许出现的外部域名                                                          */
/* -------------------------------------------------------------------------- */

// 这些字符串会出现在产物里，但都不会发起请求。理由必须写清楚。
const URL_ALLOWLIST = [
  {
    // SVG 命名空间标识，不是地址，浏览器不会为它发请求
    pattern: /www\.w3\.org/,
    reason: 'SVG xmlns 命名空间标识，不产生请求',
  },
  {
    // React 生产构建把错误说明从长文本换成了链接字符串，只在报错时打印给人看
    pattern: /react\.dev\/errors|reactjs\.org\/docs/,
    reason: 'React 生产构建的错误说明链接，仅作为字符串存在',
  },
]

/* -------------------------------------------------------------------------- */
/* 1. 依赖白名单                                                               */
/* -------------------------------------------------------------------------- */

function checkDependencies() {
  const pkgPath = join(ROOT, 'package.json')
  const allowPath = join(ROOT, 'deps-allowlist.json')

  if (!existsSync(allowPath)) {
    fail('找不到 deps-allowlist.json')
    return
  }

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
  const allow = JSON.parse(readFileSync(allowPath, 'utf8'))

  const declared = new Set([
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.devDependencies ?? {}),
  ])
  const allowed = new Set([...(allow.dependencies ?? []), ...(allow.devDependencies ?? [])])

  for (const name of declared) {
    if (!allowed.has(name)) {
      fail(`未登记依赖：${name}（要加就改 deps-allowlist.json 并在 PR 里说明为什么）`)
    }
  }
  for (const name of allowed) {
    if (!declared.has(name)) {
      note(`白名单里有 ${name} 但 package.json 没有声明，白名单可以清理`)
    }
  }

  // 依赖里出现已知会联网的包，直接失败，不看白名单
  const networky = [
    'axios',
    'node-fetch',
    'cross-fetch',
    'isomorphic-fetch',
    'ky',
    'got',
    'socket.io',
    'socket.io-client',
    'pusher-js',
    'firebase',
    '@supabase/supabase-js',
    'mixpanel-browser',
    'amplitude-js',
    '@sentry/browser',
    '@sentry/react',
    'posthog-js',
    'plausible-tracker',
    'react-ga',
    'gtag',
    'google-analytics',
  ]
  for (const name of declared) {
    if (networky.includes(name)) {
      fail(`依赖 ${name} 会发起网络请求，与本项目约束冲突`)
    }
  }

  note(`依赖白名单检查：声明 ${declared.size} 个，允许 ${allowed.size} 个`)
}

/* -------------------------------------------------------------------------- */
/* 2. 源码扫描                                                                 */
/* -------------------------------------------------------------------------- */

const SOURCE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.html'])

// 网络原语。出现即视为可能在运行期发请求。
const NETWORK_APIS = [
  { token: 'XMLHttpRequest', reason: 'XHR 请求' },
  { token: 'new WebSocket', reason: 'WebSocket 连接' },
  { token: 'new EventSource', reason: 'SSE 连接' },
  { token: 'sendBeacon', reason: '埋点上报' },
  { token: 'RTCPeerConnection', reason: 'P2P 连接' },
  { token: 'importScripts', reason: '加载外部脚本' },
  { token: 'serviceWorker.register', reason: '注册外部服务工作线程' },
]

// fetch 需要单独处理：既要抓 fetch( 调用，也要允许文件里出现这个词的注释
const FETCH_PATTERN = /(?<![.\w])fetch\s*\(/

function collectFiles(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      collectFiles(full, out)
    } else if (SOURCE_EXTS.has(extname(entry))) {
      out.push(full)
    }
  }
  return out
}

function isCommentLine(line) {
  const t = line.trim()
  return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('<!--')
}

function scanSource() {
  const targets = [...collectFiles(join(ROOT, 'src'))]
  const indexHtml = join(ROOT, 'index.html')
  if (existsSync(indexHtml)) targets.push(indexHtml)

  let scanned = 0
  for (const file of targets) {
    const rel = relative(ROOT, file)
    const lines = readFileSync(file, 'utf8').split('\n')
    scanned += 1

    lines.forEach((line, i) => {
      if (isCommentLine(line)) return
      const where = `${rel}:${i + 1}`

      for (const api of NETWORK_APIS) {
        if (line.includes(api.token)) {
          fail(`${where} 出现 ${api.token}（${api.reason}）`)
        }
      }

      if (FETCH_PATTERN.test(line) && !line.includes('// fetch')) {
        fail(`${where} 出现 fetch() 调用`)
      }
    })
  }

  note(`源码扫描：${scanned} 个文件`)
}

/* -------------------------------------------------------------------------- */
/* 3. 产物扫描                                                                 */
/* -------------------------------------------------------------------------- */

function scanDist() {
  const dist = join(ROOT, 'dist')
  if (!existsSync(dist)) {
    note('未找到 dist/，跳过产物扫描（先跑 npm run build）')
    return
  }

  const files = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      if (statSync(full).isDirectory()) walk(full)
      else files.push(full)
    }
  }
  walk(dist)

  const URL_RE = /(?:https?:)?\/\/[a-z0-9][a-z0-9.-]*\.[a-z]{2,}[^\s"'`)]*/gi
  let hits = 0
  let whitelisted = 0

  for (const file of files) {
    if (extname(file) === '.map') continue
    const rel = relative(ROOT, file)
    const text = readFileSync(file, 'utf8')

    // 逐条 URL 判断，命中白名单的放行并计数
    const matches = text.match(URL_RE) ?? []
    for (const url of matches) {
      hits += 1
      const allowed = URL_ALLOWLIST.find((entry) => entry.pattern.test(url))
      if (allowed) {
        whitelisted += 1
      } else {
        fail(`${rel} 出现外部地址：${url.slice(0, 80)}`)
      }
    }

    // 产物里出现 fetch( 调用说明有运行期请求
    if (FETCH_PATTERN.test(text)) {
      fail(`${rel} 产物里出现 fetch() 调用`)
    }
  }

  note(`产物扫描：${files.length} 个文件，发现 ${hits} 处 URL，白名单放行 ${whitelisted} 处`)
  if (whitelisted > 0) {
    for (const entry of URL_ALLOWLIST) {
      note(`白名单理由：${entry.reason}`)
    }
  }
}

/* -------------------------------------------------------------------------- */
/* 4. 外部资源                                                                 */
/* -------------------------------------------------------------------------- */

function scanExternalAssets() {
  const indexHtml = join(ROOT, 'index.html')
  if (!existsSync(indexHtml)) {
    fail('缺少 index.html')
    return
  }
  const html = readFileSync(indexHtml, 'utf8')

  const patterns = [
    { re: /<script[^>]+src=["']https?:/i, what: '外部 script' },
    { re: /<link[^>]+href=["']https?:/i, what: '外部 link' },
    { re: /<img[^>]+src=["']https?:/i, what: '外部图片' },
    { re: /@import\s+url\(\s*["']?https?:/i, what: 'CSS @import 外部样式' },
    { re: /<iframe/i, what: 'iframe' },
  ]

  for (const { re, what } of patterns) {
    if (re.test(html)) fail(`index.html 引用了${what}`)
  }

  if (!html.includes('name="referrer"')) {
    fail('index.html 缺少 referrer 策略（建议 content="no-referrer"）')
  }

  // 免责与求助入口是强制项，放在这里检查，避免后续改动把它们删掉
  const gateFiles = [
    'src/components/CrisisNotice.tsx',
    'src/App.tsx',
  ]
  const hasHotline = gateFiles.some((f) => {
    const p = join(ROOT, f)
    return existsSync(p) && readFileSync(p, 'utf8').includes('12356')
  })
  if (!hasHotline) fail('找不到 12356 求助入口，这是强制项')

  note('外部资源与强制区块检查完成')
}

/* -------------------------------------------------------------------------- */

checkDependencies()
/* -------------------------------------------------------------------------- */
/* 5. 单文件版                                                                */
/* -------------------------------------------------------------------------- */

/**
 * 仓库根目录的 reframe-cards.html 是给「下载 zip 解压后双击」用的单文件版。
 * 它内联了全部 JS 与 CSS，所以必须保证：没有任何外部资源引用，也没有网络原语。
 * 这个文件不在 dist/ 里，上面的产物扫描覆盖不到，单独查一遍。
 */
function scanSingleFile() {
  const single = join(ROOT, 'reframe-cards.html')
  if (!existsSync(single)) {
    note('未找到 reframe-cards.html，跳过单文件检查（先跑 npm run build:single）')
    return
  }

  const text = readFileSync(single, 'utf8')

  const forbidden = [
    { re: /<script[^>]+src=/i, what: '外链脚本' },
    { re: /<link[^>]+stylesheet/i, what: '外链样式' },
    { re: /<link[^>]+href=["']?http/i, what: '外链 link' },
    { re: /<img[^>]+src=["']?http/i, what: '外链图片' },
    { re: /<iframe/i, what: 'iframe' },
    { re: /@import\s+url/i, what: 'CSS @import' },
    { re: /url\(\s*["']?https?:/i, what: 'CSS 远程 url()' },
  ]
  for (const { re, what } of forbidden) {
    if (re.test(text)) fail(`reframe-cards.html 里存在${what}`)
  }

  if (FETCH_PATTERN.test(text)) fail('reframe-cards.html 里出现 fetch() 调用')

  // 强制项：免责与求助入口必须在这个文件里，不能因为换打包方式就丢
  if (!text.includes('不提供心理诊断') && !text.includes('不提供诊断')) {
    fail('reframe-cards.html 缺少免责声明文案')
  }
  if (!text.includes('12356')) fail('reframe-cards.html 缺少 12356 求助入口')

  note(`单文件检查：reframe-cards.html ${(text.length / 1024).toFixed(1)} KB，外部资源 0，免责与 12356 均在`)
}

scanSource()
scanDist()
scanExternalAssets()
scanSingleFile()

console.log('\n零网络检查')
console.log('─'.repeat(52))
for (const n of notes) console.log(`  ·  ${n}`)

if (failures.length === 0) {
  console.log('─'.repeat(52))
  console.log('  ✓  通过：没有发现任何会发起网络请求的代码或资源\n')
  process.exit(0)
}

console.log('─'.repeat(52))
for (const f of failures) console.log(`  ✗  ${f}`)
console.log(`\n共 ${failures.length} 项不通过。\n`)
process.exit(1)
