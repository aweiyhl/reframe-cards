import { useRef, useState } from 'react'
import { CrisisCard } from '../components/CrisisNotice'
import { IconDownload, IconUpload } from '../components/Icons'
import { exportCardsAsJson, exportCardsAsMarkdownBundle } from '../lib/download'
import { localDateParts, type Card } from '../model/card'
import type { ImportResult } from '../model/json'
import type { Capabilities, StoreTier } from '../storage'

type Props = {
  cards: Card[]
  tier: StoreTier
  caps: Capabilities
  storeLabel: string
  onChangeTier: (tier: StoreTier) => void
  onReload: () => Promise<void>
  onImport: (raw: string) => Promise<ImportResult | null>
}

const TIER_LABEL: Record<StoreTier, string> = {
  'fsa-dir': '你选的文件夹（每次一个 .md）',
  opfs: '浏览器本地私有目录',
  idb: '浏览器本地数据库',
}

export function DataPage({ cards, tier, caps, storeLabel, onChangeTier, onReload, onImport }: Props) {
  const [importState, setImportState] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const reviewed = cards.filter((c) => Boolean(c.review)).length
  const rate = cards.length > 0 ? Math.round((reviewed / cards.length) * 100) : 0

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setImportState(null)
    try {
      const text = await file.text()
      const result = await onImport(text)
      if (!result) {
        setImportState('导入失败：当前存储位置还没准备好')
      } else {
        const parts = [`新增 ${result.added} 张`, `合并 ${result.merged} 张`]
        if (result.skipped > 0) parts.push(`跳过 ${result.skipped} 条`)
        setImportState(`导入完成：${parts.join('，')}。${result.errors[0] ?? ''}`)
      }
      await onReload()
    } catch {
      setImportState('读不了这个文件，换一个再试')
    } finally {
      setBusy(false)
    }
  }

  const switchTier = (next: StoreTier) => {
    if (next === tier) return
    const ok = window.confirm(
      `切换到「${TIER_LABEL[next]}」？\n\n切换后你看到的是那个位置的内容，当前位置的记录不会自动搬过去。要保留现有记录，请先在这里导出 JSON。`,
    )
    if (ok) onChangeTier(next)
  }

  return (
    <section className="data">
      <header className="page-head">
        <h1>数据</h1>
        <p>{storeLabel}</p>
      </header>

      <div className="stat-grid">
        <div className="stat">
          <span className="stat-num">{cards.length}</span>
          <span className="stat-label">张卡</span>
        </div>
        <div className="stat">
          <span className="stat-num">{reviewed}</span>
          <span className="stat-label">已回看</span>
        </div>
        <div className="stat">
          <span className="stat-num">{rate}%</span>
          <span className="stat-label">回看率</span>
        </div>
      </div>

      <div className="panel">
        <h2>导出</h2>
        <p className="panel-lead">
          JSON 是唯一能完整还原的格式，包含所有卡片和回看记录。Markdown 合集只是方便阅读的副本。
        </p>
        <div className="btn-row">
          <button
            className="btn btn-primary"
            type="button"
            disabled={cards.length === 0}
            onClick={() => exportCardsAsJson(cards)}
          >
            <IconDownload size={16} /> 导出 JSON
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={cards.length === 0}
            onClick={() => exportCardsAsMarkdownBundle(cards)}
          >
            <IconDownload size={16} /> 导出 Markdown 合集
          </button>
        </div>
      </div>

      <div className="panel">
        <h2>导入</h2>
        <p className="panel-lead">
          选一个之前导出的 JSON 文件。同一张卡不会重复，回看记录取较新的那份。
        </p>
        <div className="btn-row">
          <button
            className="btn btn-ghost"
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <IconUpload size={16} /> {busy ? '导入中…' : '选择 JSON 文件'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => void handleFile(e)}
          />
        </div>
        {importState && <p className="panel-result">{importState}</p>}
      </div>

      <div className="panel">
        <h2>记录存在哪</h2>
        <p className="panel-lead">
          当前：{TIER_LABEL[tier]}。以下是这台设备支持的选项，换一台设备或换一个浏览器，
          看到的是各自独立的记录。
        </p>
        <div className="tier-list">
          {caps.fsaDir && (
            <button
              type="button"
              className={tier === 'fsa-dir' ? 'tier is-active' : 'tier'}
              onClick={() => switchTier('fsa-dir')}
            >
              <strong>文件夹</strong>
              <span>每次练习写一个 .md，可用任意编辑器打开</span>
            </button>
          )}
          {caps.opfs && (
            <button
              type="button"
              className={tier === 'opfs' ? 'tier is-active' : 'tier'}
              onClick={() => switchTier('opfs')}
            >
              <strong>浏览器私有目录</strong>
              <span>看不见具体文件，需要用导出取走</span>
            </button>
          )}
          <button
            type="button"
            className={tier === 'idb' ? 'tier is-active' : 'tier'}
            onClick={() => switchTier('idb')}
          >
            <strong>本地数据库</strong>
            <span>兜底方案，清理浏览器数据会一起清掉</span>
          </button>
        </div>
        {cards.length > 0 && (
          <p className="panel-result">
            最早一张写于 {localDateParts(cards[cards.length - 1]?.createdAt ?? new Date().toISOString()).date}
          </p>
        )}
      </div>

      <div className="panel panel--quiet">
        <h2>关于统计</h2>
        <p className="panel-lead">
          上面这几个数字只在本机算，不会上传，也没有第三方统计。如果你想让人知道自己在用，
          截一张这个页面的图就是全部数据来源。
        </p>
      </div>

      <CrisisCard />
    </section>
  )
}
