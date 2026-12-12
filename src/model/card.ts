/**
 * Card 数据模型。纯 TypeScript，不引用任何浏览器 API，
 * 因此可以在 Node 环境里直接跑 round-trip 测试。
 */

export const SCHEMA_VERSION = 1
export const APP_ID = 'reframe-cards'
export const REVIEW_DELAY_DAYS = 7

/** 五格的固定定义。顺序即填写顺序，不可在运行时改变。 */
export const BOXES = [
  {
    key: 'situation',
    index: '01',
    label: '情境',
    hint: '发生了什么。时间、地点、在场的人。一句话就够。',
    placeholder: '周三晚上，宿舍，群里有人发了成绩排名',
  },
  {
    key: 'autoThought',
    index: '02',
    label: '自动想法',
    hint: '那一瞬间冒出来的第一句话。不用修饰，也不用讲道理。',
    placeholder: '我完了，所有人都看到我考得最差',
  },
  {
    key: 'evidenceFor',
    index: '03',
    label: '支持证据',
    hint: '有哪些事实站在这个想法一边。尽量只写事实。',
    placeholder: '这次确实排在后面',
  },
  {
    key: 'evidenceAgainst',
    index: '04',
    label: '反对证据',
    hint: '有哪些事实和它不完全一致。哪怕很小的一条也算。',
    placeholder: '上个月那门课考得还行；排名只发了总分',
  },
  {
    key: 'alternative',
    index: '05',
    label: '替代想法',
    hint: '看完两边证据之后，你更愿意相信的那句话。',
    placeholder: '这次考差了，不代表我这个人不行',
  },
] as const

export type BoxKey = (typeof BOXES)[number]['key']

export type BoxContent = Record<BoxKey, string>

export type Review = {
  reviewedAt: string
  alternativeNow: string
  note: string
}

export type Card = BoxContent & {
  schemaVersion: number
  id: string
  createdAt: string
  reviewDueAt: string
  review?: Review
}

export type Draft = BoxContent

export const EMPTY_DRAFT: Draft = {
  situation: '',
  autoThought: '',
  evidenceFor: '',
  evidenceAgainst: '',
  alternative: '',
}

/** 生成一个 32 位十六进制 id。使用 crypto.randomUUID 时取去掉连字符的前 32 位。 */
export function newId(randomUuid: string = crypto.randomUUID()): string {
  return randomUuid.replace(/-/g, '').slice(0, 32)
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString()
}

/** 从草稿生成一张卡。createdAt 允许注入，便于测试。 */
export function cardFromDraft(draft: Draft, createdAt: string = new Date().toISOString(), id?: string): Card {
  // 入口统一 trim，保证序列化往返前后完全一致（Markdown 段落的空白无法保留）
  const clean = {} as BoxContent
  for (const box of BOXES) clean[box.key] = draft[box.key].trim()

  return {
    schemaVersion: SCHEMA_VERSION,
    id: id ?? newId(),
    createdAt,
    reviewDueAt: addDays(createdAt, REVIEW_DELAY_DAYS),
    ...clean,
  }
}

/** 五格是否至少有一格写过东西。全空视为无效草稿。 */
export function draftHasContent(draft: Draft): boolean {
  return BOXES.some((b) => draft[b.key].trim().length > 0)
}

/** 五格是否全部填满。用于界面上的完成度提示，不做强制。 */
export function draftIsComplete(draft: Draft): boolean {
  return BOXES.every((b) => draft[b.key].trim().length > 0)
}

/** 到期日是否已到或已过。传入 now 便于测试。 */
export function isDue(card: Card, now: Date = new Date()): boolean {
  const due = new Date(card.reviewDueAt).getTime()
  return Number.isFinite(due) && now.getTime() >= due
}

/** 距离到期还有几天。已到期返回 0。 */
export function daysUntilDue(card: Card, now: Date = new Date()): number {
  const due = new Date(card.reviewDueAt).getTime()
  if (!Number.isFinite(due)) return 0
  const diff = due - now.getTime()
  return diff <= 0 ? 0 : Math.ceil(diff / 86_400_000)
}

/** 本地日期字符串，用于文件名与标题。按本地时区，不用 UTC 日期。 */
export function localDateParts(iso: string): { date: string; time: string } {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}${pad(d.getMinutes())}`,
  }
}

/**
 * 从情境生成一个可读的文件名片段。
 * 只保留中文、字母、数字，其余替换为连字符，长度上限 12。
 */
export function slugFromSituation(situation: string, maxLen = 12): string {
  const cleaned = situation
    .trim()
    .replace(/[\s\u3000]+/g, '-')
    .replace(/[^\p{Script=Han}a-zA-Z0-9-]/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
  const cut = cleaned.slice(0, maxLen).replace(/-$/, '')
  return cut.length > 0 ? cut : 'card'
}
