/**
 * 把 dist/ 的产物打成一个可双击打开的 HTML 单文件。
 *
 * 为什么需要：file:// 下浏览器以 CORS 拦截 type="module" 的外部脚本和外部样式表，
 * 双击 dist/index.html 会白屏。把 JS 与 CSS 内联进 HTML，就不存在外部请求。
 *
 * 前置条件：vite 产物必须是单 chunk、且不含 import/export 模块语法。
 * 脚本会逐项校验，不满足就报错退出，不做静默降级。
 *
 * 零依赖，只用 node 内置模块。
 */

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const DIST = join(ROOT, 'dist')
const ASSETS = join(DIST, 'assets')

function fail(message) {
  console.error('✗ ' + message)
  process.exit(1)
}

if (!existsSync(join(DIST, 'index.html'))) {
  fail('dist/index.html 不存在，先跑 npm run build')
}
if (!existsSync(ASSETS)) {
  fail('dist/assets 不存在，先跑 npm run build')
}

const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const files = readdirSync(ASSETS)
const jsFiles = files.filter((f) => f.endsWith('.js'))
const cssFiles = files.filter((f) => f.endsWith('.css'))

if (jsFiles.length !== 1) fail('期望恰好 1 个 JS 产物，实际 ' + jsFiles.length + ' 个')
if (cssFiles.length !== 1) fail('期望恰好 1 个 CSS 产物，实际 ' + cssFiles.length + ' 个')

const jsPath = join(ASSETS, jsFiles[0])
const cssPath = join(ASSETS, cssFiles[0])
const js = readFileSync(jsPath, 'utf8')
const css = readFileSync(cssPath, 'utf8')

// 产物必须是经典脚本形态，否则内联成普通 <script> 会语法错误
if (/^\s*(import|export)\s/m.test(js) || /[^.\w](export\s*\{|export\s+default)/.test(js)) {
  fail('JS 产物含 import/export 模块语法，不能内联为经典脚本')
}
if (/import\.meta/.test(js)) {
  fail('JS 产物含 import.meta，file:// 下无法求值')
}

// 内联后若出现 </script 或 </style 会提前闭合标签，必须转义
const jsInline = js.replace(/<\/script/gi, '<\\/script')
const cssInline = css.replace(/<\/style/gi, '<\\/style')

let out = html

// 1. 删掉 file:// 提示块（单文件版本来就能跑，不需要这段）
const noticeRe = /\s*<!-- FILE_PROTOCOL_NOTICE_START[\s\S]*?FILE_PROTOCOL_NOTICE_END -->\s*/
if (!noticeRe.test(out)) fail('index.html 里找不到 FILE_PROTOCOL_NOTICE 标记')
out = out.replace(noticeRe, '\n')

// 2. CSS 链接替换为内联 style
const cssLinkRe = new RegExp(
  '<link[^>]*rel="stylesheet"[^>]*href="[^"]*' +
    cssFiles[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
    '"[^>]*>',
)
if (!cssLinkRe.test(out)) fail('index.html 里找不到 CSS 外链标签')
out = out.replace(cssLinkRe, () => '<style>\n' + cssInline + '\n</style>')

// 3. 模块脚本替换为内联经典脚本
//    注意：module 脚本默认 defer，换成普通脚本后会在解析到该标签时立即执行。
//    原产物把 script 放在 <head>，此时 #root 还没解析出来，内联必须挪到 </body> 之前。
const jsScriptRe = new RegExp(
  '<script[^>]*src="[^"]*' + jsFiles[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*></script>',
)
if (!jsScriptRe.test(out)) fail('index.html 里找不到 JS 外链标签')
out = out.replace(jsScriptRe, () => '')
if (!out.includes('</body>')) fail('index.html 里找不到 </body>')
out = out.replace('</body>', () => '<script>\n' + jsInline + '\n</script>\n  </body>')

// 4. 收尾校验：不许残留任何外部资源引用
const leftovers = [
  ['外链脚本', /<script[^>]+src=/i],
  ['外链样式', /<link[^>]+stylesheet/i],
  ['外链图片', /<(img|image)[^>]+src=["']?(?!data:)/i],
  ['CSS @import', /@import\s+url/i],
  ['CSS 远程 url()', /url\(\s*["']?https?:/i],
]
for (const [name, re] of leftovers) {
  if (re.test(out)) fail('内联后仍存在' + name)
}

// 5. 写出
const stamp = new Date().toISOString().slice(0, 10)
out = out.replace(
  '</head>',
  '  <!-- 单文件版本，构建于 ' + stamp + '。双击即可打开，不发任何网络请求。 -->\n  </head>',
)

// 只写仓库根目录一份，dist/ 留原始的 index.html + assets 供托管
const target = join(ROOT, 'reframe-cards.html')
writeFileSync(target, out, 'utf8')

const size = statSync(target).size
console.log('✓ 单文件已生成：reframe-cards.html')
console.log('  体积 ' + (size / 1024).toFixed(1) + ' KB，内联 1 个 JS + 1 个 CSS')
console.log('  外部资源引用：0')
