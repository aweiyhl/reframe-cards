#!/usr/bin/env node
/**
 * 数据往返检查。
 *
 * 这是「导出的 JSON 必须能重新导入」以及「Markdown 能无损反解」的唯一证据来源。
 * 用 esbuild 把 src/model 打成一个 Node 可加载的模块，然后跑断言。
 * 模型层刻意不依赖任何浏览器 API，就是为了能在 CI 里这样测。
 */

import { build } from 'esbuild'
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
// 只清理自己这个子目录，不要动 .tmp 下的其他内容
const TMP = join(ROOT, '.tmp', 'roundtrip')

rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })

const outfile = join(TMP, 'model.mjs')

await build({
  entryPoints: [join(ROOT, 'src/model/index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  outfile,
  logLevel: 'silent',
})

const model = await import(pathToFileURL(outfile).href)
const {
  BOXES,
  SCHEMA_VERSION,
  cardFromDraft,
  cardFingerprint,
  daysUntilDue,
  isDue,
  exportToJson,
  parseImport,
  toMarkdown,
  fromMarkdown,
  fileNameFor,
  slugFromSituation,
} = model

/* -------------------------------------------------------------------------- */

const results = []

function check(name, fn) {
  try {
    fn()
    results.push({ ok: true, name })
  } catch (error) {
    results.push({ ok: false, name, error: error instanceof Error ? error.message : String(error) })
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}：期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`)
  }
}

/* -------------------------------------------------------------------------- */
/* 测试数据                                                                    */
/* -------------------------------------------------------------------------- */

const T0 = '2026-12-11T02:30:00.000Z'
const T1 = '2026-12-10T14:05:00.000Z'

function card(id, createdAt, draft, review) {
  const base = cardFromDraft({ ...draft }, createdAt, id)
  return review ? { ...base, review } : base
}

const fullDraft = {
  situation: '周三晚上，宿舍，群里有人发了成绩排名',
  autoThought: '我完了，所有人都看到我考得最差',
  evidenceFor: '这次确实排在后面',
  evidenceAgainst: '上个月那门课考得还行；排名只发了总分',
  alternative: '这次考差了，不代表我这个人不行',
}

const partialDraft = {
  situation: '被当众点名批评',
  autoThought: '他们都觉得我很蠢',
  evidenceFor: '',
  evidenceAgainst: '',
  alternative: '',
}

const emptyDraft = {
  situation: '',
  autoThought: '',
  evidenceFor: '',
  evidenceAgainst: '',
  alternative: '',
}

// 内容里故意塞入会和结构撞车的行，检验转义是否成立
const trickyDraft = {
  situation: '第一行\n第二行\n## 01 情境\n### 补充',
  autoThought: '# 一级标题\n---\n"双引号" 和 \'单引号\'',
  evidenceFor: '**粗体** _斜体_ `代码`',
  evidenceAgainst: 'emoji 😮‍💨 和中文标点：；「」（）',
  alternative: '  前后有空格  ',
}

const sample = [
  card('a1b2c3d4e5f60718', T0, fullDraft, {
    reviewedAt: '2026-12-18T03:10:00.000Z',
    alternativeNow: '考差一次而已，我还能做别的',
    note: '排名后来没人再提',
  }),
  card('b2c3d4e5f6071829', T1, partialDraft),
  card('c3d4e5f607182930', T1, emptyDraft),
  card('d4e5f60718293041', T0, trickyDraft),
]

/* -------------------------------------------------------------------------- */
/* 1. JSON 往返                                                                */
/* -------------------------------------------------------------------------- */

check('JSON 往返：导出再导入，指纹完全一致', () => {
  const json = exportToJson(sample, '2026-12-20T00:00:00.000Z')
  const imported = parseImport(json, [])
  assertEqual(imported.errors.length, 0, '错误条数')
  assertEqual(imported.cards.length, sample.length, '卡片数量')

  const expected = sample.map(cardFingerprint).sort()
  const actual = imported.cards.map(cardFingerprint).sort()
  assertEqual(JSON.stringify(actual), JSON.stringify(expected), '指纹集合')
})

check('JSON 往返：包含 review 的卡不丢回看内容', () => {
  const json = exportToJson([sample[0]], '2026-12-20T00:00:00.000Z')
  const imported = parseImport(json, [])
  assert(imported.cards[0]?.review, 'review 丢了')
  assertEqual(imported.cards[0].review.alternativeNow, fullDraft.alternative ? '考差一次而已，我还能做别的' : '', '替代想法')
})

check('JSON 重复导入是幂等的', () => {
  const json = exportToJson(sample, '2026-12-20T00:00:00.000Z')
  const once = parseImport(json, [])
  const twice = parseImport(json, once.cards)
  assertEqual(twice.added, 0, '第二次导入新增数')
  assertEqual(twice.merged, sample.length, '第二次导入合并数')
  assertEqual(twice.cards.length, sample.length, '总数')
  assertEqual(
    JSON.stringify(twice.cards.map(cardFingerprint).sort()),
    JSON.stringify(once.cards.map(cardFingerprint).sort()),
    '二次导入后指纹',
  )
})

/* -------------------------------------------------------------------------- */
/* 2. Markdown 往返                                                            */
/* -------------------------------------------------------------------------- */

check('Markdown 往返：每张卡单独反解后指纹一致', () => {
  for (const original of sample) {
    const md = toMarkdown(original)
    const back = fromMarkdown(md)
    assert(back, `反解失败：${original.id}`)
    assertEqual(cardFingerprint(back), cardFingerprint(original), `卡片 ${original.id}`)
  }
})

check('Markdown 往返：正文里的结构标题不会切错格子', () => {
  const md = toMarkdown(sample[3])
  const back = fromMarkdown(md)
  assert(back, '反解失败')
  assertEqual(back.situation, trickyDraft.situation, '情境')
  assertEqual(back.autoThought, trickyDraft.autoThought, '自动想法')
})

check('Markdown 往返：缺 id 的文本被拒绝，不产生孤儿卡', () => {
  const md = '# 随便一篇笔记\n\n没有 front matter'
  assertEqual(fromMarkdown(md), null, '应当返回 null')
})

check('Markdown 往返：给 fallbackId 时能接受缺 id 的文件', () => {
  const md = '# 2026-12-11\n\n## 01 情境\n只有情境'
  const back = fromMarkdown(md, 'ffffeeee11112222')
  assert(back, '应当能反解')
  assertEqual(back.id, 'ffffeeee11112222', 'id 回退')
})

check('Markdown 里 front matter 的五个字段都在', () => {
  const md = toMarkdown(sample[0])
  for (const key of ['id:', 'schemaVersion:', 'createdAt:', 'reviewDueAt:', 'app: reframe-cards']) {
    assert(md.includes(key), `缺少 ${key}`)
  }
})

/* -------------------------------------------------------------------------- */
/* 3. 容错                                                                     */
/* -------------------------------------------------------------------------- */

check('坏数据逐条跳过，不整体失败', () => {
  const bad = JSON.stringify([
    { id: '', createdAt: T0 },
    { id: 'x', createdAt: '不是时间' },
    'null',
    42,
    { id: 'good000000000001', createdAt: T0, situation: '唯一一条好数据' },
  ])
  const result = parseImport(bad, [])
  assertEqual(result.added, 1, '有效条数')
  assertEqual(result.skipped, 4, '跳过条数')
  assert(result.errors.length > 0, '应当有错误说明')
})

check('非 JSON 输入给出明确错误', () => {
  const result = parseImport('这不是 JSON', [])
  assertEqual(result.cards.length, 0, '卡片数')
  assert(result.errors[0]?.includes('JSON'), '错误信息应当提到 JSON')
})

check('兼容裸数组与单个对象两种输入', () => {
  const asArray = parseImport(JSON.stringify(sample), [])
  assertEqual(asArray.cards.length, sample.length, '裸数组')

  const single = parseImport(JSON.stringify(sample[0]), [])
  assertEqual(single.cards.length, 1, '单个对象')
})

check('合并时保留较新的回看记录', () => {
  const older = card('e5f6071829304152', T0, fullDraft, {
    reviewedAt: '2026-12-18T00:00:00.000Z',
    alternativeNow: '旧',
    note: '',
  })
  const newer = card('e5f6071829304152', T0, fullDraft, {
    reviewedAt: '2026-12-25T00:00:00.000Z',
    alternativeNow: '新',
    note: '',
  })
  const merged = parseImport(JSON.stringify([newer]), [older])
  assertEqual(merged.cards[0]?.review?.alternativeNow, '新', '应当保留较新的回看')
})

/* -------------------------------------------------------------------------- */
/* 4. 派生逻辑                                                                 */
/* -------------------------------------------------------------------------- */

check('文件名含日期、时间与 id 前缀，且不含路径分隔符', () => {
  const name = fileNameFor(sample[0])
  assert(/^\d{4}-\d{2}-\d{2}-\d{4}-/.test(name), `文件名格式不对：${name}`)
  assert(name.includes(sample[0].id.slice(0, 8)), '文件名缺少 id 前缀')
  assert(!/[/\\:*?"<>|]/.test(name), '文件名含非法字符')
  assert(name.endsWith('.md'), '扩展名不对')
})

check('情境为空时文件名仍有可读片段', () => {
  assertEqual(slugFromSituation(''), 'card', '空情境')
  assertEqual(slugFromSituation('   '), 'card', '纯空白')
  assert(slugFromSituation('!!!').length > 0, '纯符号也要有结果')
})

check('到期判断与剩余天数', () => {
  const c = card('f60718293041526a', T0, fullDraft)
  assertEqual(isDue(c, new Date('2026-12-17T00:00:00.000Z')), false, '未到期')
  assertEqual(isDue(c, new Date('2026-12-18T02:30:00.000Z')), true, '已到期')
  assertEqual(daysUntilDue(c, new Date('2026-12-11T02:30:00.000Z')), 7, '剩余天数')
  assertEqual(daysUntilDue(c, new Date('2026-12-18T02:30:00.000Z')), 0, '到期当天为 0')
})

check('五格定义完整且顺序固定', () => {
  assertEqual(BOXES.length, 5, '格数')
  assertEqual(BOXES.map((b) => b.key).join(','), 'situation,autoThought,evidenceFor,evidenceAgainst,alternative', '顺序')
  assertEqual(BOXES.map((b) => b.index).join(','), '01,02,03,04,05', '编号')
})

check('schema 版本写进每一张卡', () => {
  assertEqual(sample[0].schemaVersion, SCHEMA_VERSION, 'schemaVersion')
})

/* -------------------------------------------------------------------------- */

const passed = results.filter((r) => r.ok).length
const failed = results.filter((r) => !r.ok)

console.log('\n数据往返检查')
console.log('─'.repeat(52))
for (const r of results) {
  console.log(`  ${r.ok ? '✓' : '✗'}  ${r.name}`)
  if (!r.ok) console.log(`     ${r.error}`)
}
console.log('─'.repeat(52))

if (failed.length === 0) {
  console.log(`  ✓  ${passed} / ${results.length} 通过\n`)
  rmSync(TMP, { recursive: true, force: true })
  process.exit(0)
}

console.log(`  ✗  ${failed.length} 项失败，${passed} 项通过\n`)
process.exit(1)
