import { localDateParts } from '../model/card'
import { exportToJson } from '../model/json'
import { toMarkdown } from '../model/markdown'
import type { Card } from '../model/card'

/** 触发一次本地下载。不涉及任何网络请求。 */
export function downloadText(filename: string, text: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function stamp(): string {
  const { date, time } = localDateParts(new Date().toISOString())
  return `${date}-${time}`
}

export function exportCardsAsJson(cards: Card[]): void {
  downloadText(`reframe-cards-${stamp()}.json`, exportToJson(cards), 'application/json;charset=utf-8')
}

/**
 * 把所有卡拼成一个可阅读的 Markdown 合集。
 * 这是给人看的阅读副本，不适合再拆回单卡；恢复数据请用 JSON。
 */
export function exportCardsAsMarkdownBundle(cards: Card[]): void {
  const parts = cards.map((card) => `<!-- ===== ${card.id} ===== -->\n\n${toMarkdown(card)}`)
  const text = `# reframe-cards 合集 · ${stamp()}\n\n共 ${cards.length} 张。这是阅读副本，恢复数据请使用 JSON 导出。\n\n${parts.join('\n')}`
  downloadText(`reframe-cards-${stamp()}.md`, text, 'text/markdown;charset=utf-8')
}
