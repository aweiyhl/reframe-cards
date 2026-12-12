import { useState } from 'react'
import { FiveBox } from '../components/FiveBox'
import { localDateParts, type Card } from '../model/card'

type Props = {
  card: Card
  onSave: (card: Card, message: string) => Promise<void>
  onBack: () => void
}

export function ReviewPage({ card, onSave, onBack }: Props) {
  const [alternativeNow, setAlternativeNow] = useState(card.review?.alternativeNow ?? '')
  const [note, setNote] = useState(card.review?.note ?? '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(Boolean(card.review))

  const { date } = localDateParts(card.createdAt)
  const { date: dueDate } = localDateParts(card.reviewDueAt)

  const submit = async () => {
    if (alternativeNow.trim().length === 0 && note.trim().length === 0) return
    setSaving(true)
    try {
      const updated: Card = {
        ...card,
        review: {
          reviewedAt: new Date().toISOString(),
          alternativeNow: alternativeNow.trim(),
          note: note.trim(),
        },
      }
      await onSave(updated, '回看已记下。')
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  const canSave = alternativeNow.trim().length > 0 || note.trim().length > 0

  return (
    <section className="review">
      <header className="page-head">
        <button className="link-back" type="button" onClick={onBack}>
          返回清单
        </button>
        <h1>七天后再看</h1>
        <p>
          写于 {date}，今天 {localDateParts(new Date().toISOString()).date}（原定 {dueDate}
          ）。
        </p>
      </header>

      <p className="review-lead">
        一栏是你当时写的，另一栏是现在的你。不用评判当时写得对不对，只看两边的差别。
      </p>

      <div className="compare">
        <div className="compare-side">
          <div className="compare-label">当时写的</div>
          <FiveBox value={card} readOnly variant="read" />
        </div>

        <div className="compare-side compare-side--now">
          <div className="compare-label">今天再看</div>

          <div className="box">
            <label className="box-head" htmlFor="review-alternative">
              <span className="box-index">05</span>
              <span className="box-label">替代想法 · 现在</span>
            </label>
            <textarea
              id="review-alternative"
              className="box-input"
              rows={4}
              value={alternativeNow}
              placeholder="如果今天再遇到同一件事，你会对自己说什么"
              onChange={(e) => setAlternativeNow(e.target.value)}
              spellCheck={false}
            />
          </div>

          <div className="box">
            <label className="box-head" htmlFor="review-note">
              <span className="box-index" aria-hidden="true">{'\u00A0'}</span>
              <span className="box-label">补充</span>
            </label>
            <textarea
              id="review-note"
              className="box-input"
              rows={4}
              value={note}
              placeholder="这几天有没有发生什么和这件事有关的"
              onChange={(e) => setNote(e.target.value)}
              spellCheck={false}
            />
          </div>
        </div>
      </div>

      <div className="write-actions">
        <button
          className="btn btn-primary"
          type="button"
          disabled={saving || !canSave}
          onClick={() => void submit()}
        >
          {saving ? '保存中…' : saved ? '更新回看' : '记下这次回看'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onBack}>
          看完了
        </button>
      </div>

      {!canSave && <p className="write-note">右边留空也可以直接离开，不用勉强写点什么。</p>}
    </section>
  )
}
