import { IconArrow, IconClock, IconTrash } from '../components/Icons'
import { daysUntilDue, isDue, localDateParts, type Card } from '../model/card'
import type { StoreTier } from '../storage'

type Props = {
  cards: Card[]
  tier: StoreTier
  storeLabel: string
  onNavigate: (path: string) => void
  onRemove: (id: string) => Promise<void>
}

function preview(card: Card): string {
  const text = card.situation.trim() || card.autoThought.trim()
  return text.length > 60 ? `${text.slice(0, 60)}…` : text || '（未填写情境）'
}

export function ListPage({ cards, tier, storeLabel, onNavigate, onRemove }: Props) {
  const now = new Date()
  const due = cards.filter((c) => !c.review && isDue(c, now))
  const rest = cards.filter((c) => !due.includes(c))
  const reviewed = cards.filter((c) => Boolean(c.review)).length

  const askRemove = (card: Card) => {
    const date = localDateParts(card.createdAt).date
    const tail = tier === 'fsa-dir' ? '对应的文件会从文件夹里删掉' : '这张记录会从本机浏览器里删掉'
    if (window.confirm(`删除 ${date} 这张卡？${tail}，无法撤销。`)) {
      void onRemove(card.id)
    }
  }

  return (
    <section className="list">
      <header className="page-head">
        <h1>清单</h1>
        <p>
          共 {cards.length} 张 · 待回看 {due.length} · 已回看 {reviewed}
        </p>
      </header>

      {cards.length === 0 && (
        <div className="empty">
          <h2>还没有任何一张卡</h2>
          <p>第一次不用写完整。先写清楚发生了什么，和当时脑子里冒出来的那句话。</p>
          <button className="btn btn-primary" type="button" onClick={() => onNavigate('#/write')}>
            写第一张
          </button>
        </div>
      )}

      {due.length > 0 && (
        <div className="due-block">
          <div className="section-label">
            <IconClock size={15} />
            <span>可以回看了</span>
          </div>
          {due.map((card) => (
            <button
              key={card.id}
              type="button"
              className="card-row card-row--due"
              onClick={() => onNavigate(`#/review/${card.id}`)}
            >
              <div className="card-row-main">
                <span className="card-date">{localDateParts(card.createdAt).date}</span>
                <span className="card-preview">{preview(card)}</span>
              </div>
              <span className="card-meta">满 7 天</span>
              <IconArrow size={16} />
            </button>
          ))}
        </div>
      )}

      {rest.length > 0 && (
        <div className="all-block">
          <div className="section-label">
            <span>{due.length > 0 ? '其余记录' : '全部记录'}</span>
          </div>
          {rest.map((card) => {
            const days = daysUntilDue(card, now)
            return (
              <div key={card.id} className="card-row-wrap">
                <button
                  type="button"
                  className="card-row"
                  onClick={() => onNavigate(`#/review/${card.id}`)}
                >
                  <div className="card-row-main">
                    <span className="card-date">{localDateParts(card.createdAt).date}</span>
                    <span className="card-preview">{preview(card)}</span>
                  </div>
                  <span className="card-meta">
                    {card.review ? '已回看' : days > 0 ? `${days} 天后` : '今天可看'}
                  </span>
                  <IconArrow size={16} />
                </button>
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="删除这张卡"
                  title="删除这张卡"
                  onClick={() => askRemove(card)}
                >
                  <IconTrash size={16} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {cards.length > 0 && (
        <p className="list-foot">
          记录位置：{storeLabel}
          {tier === 'fsa-dir' ? '。每张卡对应一个 .md 文件。' : '。请用「数据」页定期导出。'}
        </p>
      )}
    </section>
  )
}
