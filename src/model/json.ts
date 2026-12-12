/**
 * JSON 导入导出。纯 TypeScript，无浏览器 API 依赖。
 * 导出的 JSON 必须能无损重新导入，这是 AC4 的验收对象。
 */

import { APP_ID, BOXES, SCHEMA_VERSION, type Card } from './card'

export type ExportPayload = {
  app: string
  schemaVersion: number
  exportedAt: string
  count: number
  cards: Card[]
}

export type ImportResult = {
  cards: Card[]
  added: number
  merged: number
  skipped: number
  errors: string[]
}

export function buildExport(cards: Card[], exportedAt: string = new Date().toISOString()): ExportPayload {
  const sorted = [...cards].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    count: sorted.length,
    cards: sorted,
  }
}

export function exportToJson(cards: Card[], exportedAt?: string): string {
  return JSON.stringify(buildExport(cards, exportedAt), null, 2) + '\n'
}

// 入口统一 trim，和 Markdown 序列化的行为保持一致，保证往返后指纹不变
function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeCard(raw: unknown): Card | null {
  if (typeof raw !== 'object' || raw === null) return null
  const obj = raw as Record<string, unknown>

  const id = asString(obj['id']).trim()
  if (id.length === 0) return null

  const createdAtRaw = asString(obj['createdAt'])
  if (createdAtRaw.length === 0 || Number.isNaN(Date.parse(createdAtRaw))) return null
  const createdAt = new Date(createdAtRaw).toISOString()

  const schemaVersion = Number(obj['schemaVersion'] ?? SCHEMA_VERSION)
  if (!Number.isFinite(schemaVersion)) return null

  const dueRaw = asString(obj['reviewDueAt'])
  const reviewDueAt =
    dueRaw.length > 0 && !Number.isNaN(Date.parse(dueRaw))
      ? new Date(dueRaw).toISOString()
      : new Date(new Date(createdAt).getTime() + 7 * 86_400_000).toISOString()

  const card: Card = {
    schemaVersion,
    id,
    createdAt,
    reviewDueAt,
    situation: asString(obj['situation']),
    autoThought: asString(obj['autoThought']),
    evidenceFor: asString(obj['evidenceFor']),
    evidenceAgainst: asString(obj['evidenceAgainst']),
    alternative: asString(obj['alternative']),
  }

  const reviewRaw = obj['review']
  if (typeof reviewRaw === 'object' && reviewRaw !== null) {
    const r = reviewRaw as Record<string, unknown>
    const reviewedAtRaw = asString(r['reviewedAt'])
    if (reviewedAtRaw.length > 0 && !Number.isNaN(Date.parse(reviewedAtRaw))) {
      card.review = {
        reviewedAt: new Date(reviewedAtRaw).toISOString(),
        alternativeNow: asString(r['alternativeNow']),
        note: asString(r['note']),
      }
    }
  }

  return card
}

/** 合并同 id 的卡：字段以已有为准，review 取时间较新的一个。 */
function mergeCard(existing: Card, incoming: Card): Card {
  if (!incoming.review) return existing
  if (!existing.review) return { ...existing, review: incoming.review }
  const existingTime = Date.parse(existing.review.reviewedAt)
  const incomingTime = Date.parse(incoming.review.reviewedAt)
  return incomingTime > existingTime ? { ...existing, review: incoming.review } : existing
}

/**
 * 解析导入的 JSON。
 * 兼容三种输入：本工具导出的载荷、裸数组、单个对象。
 * 逐条校验，坏数据跳过并记在 errors 里，不整体失败。
 */
export function parseImport(raw: string, existing: Card[] = []): ImportResult {
  const result: ImportResult = { cards: [...existing], added: 0, merged: 0, skipped: 0, errors: [] }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    result.errors.push('文件不是合法 JSON')
    return result
  }

  let list: unknown[]
  if (Array.isArray(parsed)) {
    list = parsed
  } else if (typeof parsed === 'object' && parsed !== null) {
    const obj = parsed as Record<string, unknown>
    const cardsField = obj['cards']
    if (Array.isArray(cardsField)) {
      list = cardsField
    } else if (typeof obj['id'] === 'string') {
      list = [obj]
    } else {
      result.errors.push('JSON 里找不到 cards 数组')
      return result
    }
  } else {
    result.errors.push('JSON 顶层既不是对象也不是数组')
    return result
  }

  const index = new Map<string, number>()
  result.cards.forEach((c, i) => index.set(c.id, i))

  list.forEach((item, i) => {
    const card = normalizeCard(item)
    if (!card) {
      result.skipped += 1
      if (result.errors.length < 20) result.errors.push(`第 ${i + 1} 条数据缺 id 或 createdAt，已跳过`)
      return
    }
    const at = index.get(card.id)
    if (at === undefined) {
      index.set(card.id, result.cards.length)
      result.cards.push(card)
      result.added += 1
    } else {
      const current = result.cards[at]
      if (current) {
        result.cards[at] = mergeCard(current, card)
        result.merged += 1
      }
    }
  })

  result.cards.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return result
}

/** 供测试与界面使用：卡片的稳定比较键。 */
export function cardFingerprint(card: Card): string {
  return JSON.stringify([
    card.schemaVersion,
    card.id,
    card.createdAt,
    card.reviewDueAt,
    ...BOXES.map((b) => card[b.key]),
    card.review?.reviewedAt ?? '',
    card.review?.alternativeNow ?? '',
    card.review?.note ?? '',
  ])
}
