import { useEffect, useState } from 'react'
import { FiveBox } from '../components/FiveBox'
import { BOXES, EMPTY_DRAFT, cardFromDraft, draftHasContent, type BoxKey, type Card, type Draft } from '../model/card'
import { navigate } from '../lib/router'
import { detectCapabilities } from '../storage'

const DRAFT_KEY = 'reframe-cards:draft'

function loadDraft(): Draft {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (!raw) return { ...EMPTY_DRAFT }
    const parsed = JSON.parse(raw) as Partial<Draft>
    const draft: Draft = { ...EMPTY_DRAFT }
    for (const box of BOXES) {
      const value = parsed[box.key]
      if (typeof value === 'string') draft[box.key] = value
    }
    return draft
  } catch {
    return { ...EMPTY_DRAFT }
  }
}

type Props = {
  onSave: (card: Card, message: string) => Promise<void>
}

export function WritePage({ onSave }: Props) {
  const [draft, setDraft] = useState<Draft>(loadDraft)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      if (draftHasContent(draft)) {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
      } else {
        window.localStorage.removeItem(DRAFT_KEY)
      }
    } catch {
      // 存不了草稿不影响正常保存
    }
  }, [draft])

  const update = (key: BoxKey, next: string) => {
    setDraft((prev) => ({ ...prev, [key]: next }))
  }

  const submit = async () => {
    if (!draftHasContent(draft)) {
      setError('至少写一格再保存。写不出五格也没关系，先写情境和当时那句话。')
      return
    }
    setError(null)
    setSaving(true)
    try {
      const card = cardFromDraft(draft)
      await onSave(card, '已保存。七天后它会出现在清单最上面。')
      window.localStorage.removeItem(DRAFT_KEY)
      setDraft({ ...EMPTY_DRAFT })
      navigate('#/')
    } catch {
      setError('保存失败。可能是文件夹权限被收回了，回到清单页重新授权一次。')
    } finally {
      setSaving(false)
    }
  }

  const filled = BOXES.filter((b) => draft[b.key].trim().length > 0).length

  return (
    <section className="write">
      <header className="page-head">
        <h1>写一张卡</h1>
        <p>
          想到什么写什么，不用组织语言。{filled} / 5 格已填写，可以留空。
        </p>
      </header>

      <FiveBox value={draft} onChange={update} />

      {error && <p className="form-error">{error}</p>}

      <div className="write-actions">
        <button className="btn btn-primary" type="button" disabled={saving} onClick={() => void submit()}>
          {saving ? '保存中…' : '保存这张卡'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={() => navigate('#/')}>
          先不写了
        </button>
      </div>

      <p className="write-note">
        {detectCapabilities().isLocalFile
          ? '保存后，这张卡会存在这台电脑的浏览器里。你可以随时在「数据」页导出成 Markdown 带走。'
          : '保存后，磁盘上会多一个 .md 文件。草稿也会暂存在这台浏览器里，直到你保存或清空。'}
      </p>
    </section>
  )
}
