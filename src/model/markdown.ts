/**
 * Markdown 序列化与反序列化。纯 TypeScript，无浏览器 API 依赖。
 *
 * 设计目标：
 * 1. 人能直接读，Obsidian / 任意 Markdown 编辑器能打开
 * 2. 能无损反解回 Card，保证 JSON round-trip
 * 3. 不用 YAML 库，只解析我们自己生成的极简 front matter
 */

import {
  APP_ID,
  BOXES,
  SCHEMA_VERSION,
  localDateParts,
  slugFromSituation,
  type BoxKey,
  type Card,
  type Review,
} from './card'

const FRONT_MATTER_FENCE = '---'
const REVIEW_HEADING_PREFIX = '## 回看'

type FrontMatter = Record<string, string>

function headingFor(index: string, label: string): string {
  return `## ${index} ${label}`
}

/**
 * 正文里如果自己写了一行以 # 开头，会和结构标题撞车，解析时就切错了。
 * 序列化时用反斜杠转义，Markdown 渲染出来仍然是原文，源码里也能看出来被处理过。
 */
function escapeHeadings(text: string): string {
  return text.replace(/^(#{1,3} )/gm, '\\$1')
}

function unescapeHeadings(text: string): string {
  return text.replace(/^\\(#{1,3} )/gm, '$1')
}

/** 生成稳定的文件名：日期-时间-情境片段-id 前 8 位。 */
export function fileNameFor(card: Card): string {
  const { date, time } = localDateParts(card.createdAt)
  const slug = slugFromSituation(card.situation)
  return `${date}-${time}-${slug}-${card.id.slice(0, 8)}.md`
}

function serializeFrontMatter(card: Card): string {
  const { date } = localDateParts(card.createdAt)
  const lines = [
    FRONT_MATTER_FENCE,
    `id: ${card.id}`,
    `schemaVersion: ${card.schemaVersion}`,
    `app: ${APP_ID}`,
    `createdAt: ${card.createdAt}`,
    `reviewDueAt: ${card.reviewDueAt}`,
    `date: ${date}`,
    `box: five`,
  ]
  // 回看时间放在主 front matter 里，不能放在正文中，
  // 否则会混进第五格的内容里。
  if (card.review) lines.push(`reviewedAt: ${card.review.reviewedAt}`)
  lines.push(FRONT_MATTER_FENCE)
  return lines.join('\n')
}

export function toMarkdown(card: Card): string {
  const { date } = localDateParts(card.createdAt)
  const parts: string[] = [serializeFrontMatter(card), '', `# ${date}`, '']

  for (const box of BOXES) {
    const value = escapeHeadings(card[box.key].trim())
    parts.push(headingFor(box.index, box.label), '', value, '')
  }

  if (card.review) {
    const { date: reviewDate } = localDateParts(card.review.reviewedAt)
    parts.push(`${REVIEW_HEADING_PREFIX} · ${reviewDate}`, '')
    parts.push('### 替代想法 · 现在', '', escapeHeadings(card.review.alternativeNow.trim()), '')
    parts.push('### 补充', '', escapeHeadings(card.review.note.trim()), '')
  }

  return parts.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n'
}

function parseFrontMatter(source: string): { meta: FrontMatter; body: string } {
  const trimmed = source.replace(/^\uFEFF/, '')
  if (!trimmed.startsWith(FRONT_MATTER_FENCE)) {
    return { meta: {}, body: trimmed }
  }
  const end = trimmed.indexOf(`\n${FRONT_MATTER_FENCE}`, FRONT_MATTER_FENCE.length)
  if (end === -1) {
    return { meta: {}, body: trimmed }
  }
  const block = trimmed.slice(FRONT_MATTER_FENCE.length, end)
  const body = trimmed.slice(end + FRONT_MATTER_FENCE.length + 1).replace(/^\n+/, '')

  const meta: FrontMatter = {}
  for (const line of block.split('\n')) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    let value = line.slice(idx + 1).trim()
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }
    if (key.length > 0) meta[key] = value
  }
  return { meta, body }
}

/**
 * 取某个 heading 之后、下一个同级或更高级 heading 之前的内容。
 * startFrom 用于强制按顺序查找，避免正文里重复出现同名 heading 时错位。
 */
function sectionAfter(body: string, heading: string, startFrom = 0): { text: string; end: number } | null {
  const at = body.indexOf(heading, startFrom)
  if (at === -1) return null
  const lineEnd = body.indexOf('\n', at)
  if (lineEnd === -1) return { text: '', end: body.length }
  const rest = body.slice(lineEnd + 1)
  const nextHeading = /^#{1,3} /m.exec(rest)
  if (!nextHeading) {
    return { text: rest.trim(), end: body.length }
  }
  return {
    text: rest.slice(0, nextHeading.index).trim(),
    end: lineEnd + 1 + nextHeading.index,
  }
}

function cleanBoxText(text: string): string {
  const normalized = text === '（未填写）' ? '' : text
  return unescapeHeadings(normalized)
}

function parseReview(body: string, meta: FrontMatter): Review | undefined {
  const at = body.indexOf(REVIEW_HEADING_PREFIX)
  if (at === -1) return undefined
  const block = body.slice(at)

  const iso = meta['reviewedAt']
  const headingMatch = /^## 回看 · (\d{4}-\d{2}-\d{2})/m.exec(block)
  const reviewedAt = iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso).toISOString()
    : headingMatch?.[1]
      ? `${headingMatch[1]}T00:00:00.000Z`
      : new Date(0).toISOString()

  const nowBlock = sectionAfter(block, '### 替代想法 · 现在')
  const noteBlock = sectionAfter(block, '### 补充')

  const strip = (t: string | undefined) =>
    t === '（留空）' || t === undefined ? '' : unescapeHeadings(t)

  return {
    reviewedAt,
    alternativeNow: strip(nowBlock?.text),
    note: strip(noteBlock?.text),
  }
}

/**
 * 外部来的 Markdown 没有 front matter 时，从一级标题的日期推断创建时间。
 * 本工具自己生成的文件一定有 createdAt，这条只对外部笔记生效。
 */
function inferCreatedAtFromTitle(body: string): string | null {
  const match = /^#\s+(\d{4})-(\d{2})-(\d{2})\s*$/m.exec(body)
  if (!match) return null
  const [year, month, day] = [match[1], match[2], match[3]]
  if (!year || !month || !day) return null
  const parsed = new Date(`${year}-${month}-${day}T12:00:00.000Z`)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

/**
 * 从 Markdown 反解一张卡。
 * 解析不出 id 且没有 fallbackId 时返回 null，避免产生无法合并的孤儿卡片。
 */
export function fromMarkdown(source: string, fallbackId?: string): Card | null {
  const { meta, body } = parseFrontMatter(source)

  const id = meta['id'] && meta['id'].length > 0 ? meta['id'] : fallbackId
  if (!id) return null

  const declared = meta['createdAt']
  const createdAt = declared && !Number.isNaN(Date.parse(declared))
    ? new Date(declared).toISOString()
    : inferCreatedAtFromTitle(body)
  if (!createdAt) return null

  const schemaVersion = meta['schemaVersion'] ? Number(meta['schemaVersion']) : SCHEMA_VERSION
  if (!Number.isFinite(schemaVersion)) return null

  const reviewDueAt = meta['reviewDueAt'] && !Number.isNaN(Date.parse(meta['reviewDueAt']))
    ? new Date(meta['reviewDueAt']).toISOString()
    : new Date(new Date(createdAt).getTime() + 7 * 86_400_000).toISOString()

  const boxes: Partial<Record<BoxKey, string>> = {}
  // 主正文在「## 回看」之前的部分里查找，避免回看块里的内容混进来
  const reviewAt = body.indexOf(REVIEW_HEADING_PREFIX)
  const mainBody = reviewAt === -1 ? body : body.slice(0, reviewAt)

  let cursor = 0
  for (const box of BOXES) {
    const found = sectionAfter(mainBody, headingFor(box.index, box.label), cursor)
    boxes[box.key] = found ? cleanBoxText(found.text) : ''
    if (found) cursor = found.end
  }

  const card: Card = {
    schemaVersion,
    id,
    createdAt,
    reviewDueAt,
    situation: boxes.situation ?? '',
    autoThought: boxes.autoThought ?? '',
    evidenceFor: boxes.evidenceFor ?? '',
    evidenceAgainst: boxes.evidenceAgainst ?? '',
    alternative: boxes.alternative ?? '',
  }

  const review = parseReview(body, meta)
  if (review) card.review = review

  return card
}
