import { useCallback, useEffect, useMemo, useState } from 'react'
import { CrisisBar } from './components/CrisisNotice'
import { DataPage } from './pages/DataPage'
import { GatePage } from './pages/GatePage'
import { ListPage } from './pages/ListPage'
import { ReviewPage } from './pages/ReviewPage'
import { WritePage } from './pages/WritePage'
import { createStore, detectCapabilities } from './storage'
import { navigate } from './lib/router'
import { parseImport, cardFingerprint, type ImportResult } from './model/json'
import type { CardStore, StoreStatus, StoreTier } from './storage'
import type { Card } from './model/card'

export type Route =
  | { name: 'list' }
  | { name: 'write' }
  | { name: 'review'; id: string }
  | { name: 'data' }

function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '')
  if (clean.startsWith('review/')) return { name: 'review', id: clean.slice('review/'.length) }
  if (clean === 'write') return { name: 'write' }
  if (clean === 'data') return { name: 'data' }
  return { name: 'list' }
}

const ONBOARD_KEY = 'reframe-cards:onboarded'

export default function App() {
  const caps = useMemo(() => detectCapabilities(), [])
  const [tier, setTier] = useState<StoreTier>(caps.preferred)
  const [store, setStore] = useState<CardStore | null>(null)
  const [status, setStatus] = useState<StoreStatus>({ state: 'uninitialized' })
  const [cards, setCards] = useState<Card[]>([])
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  const [notice, setNotice] = useState<string | null>(null)
  // 首次访问无论哪一层存储都要先看到说明页，否则一进来就是空清单，什么都不知道
  const [onboarded, setOnboarded] = useState(() => {
    try {
      return window.localStorage.getItem(ONBOARD_KEY) === '1'
    } catch {
      return false
    }
  })

  const finishOnboarding = useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARD_KEY, '1')
    } catch {
      // 存不了标记就每次都看一遍说明，不影响使用
    }
    setOnboarded(true)
  }, [])

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const refresh = useCallback(async (target: CardStore) => {
    try {
      const next = await target.list()
      setCards(next)
    } catch {
      setCards([])
    }
  }, [])

  useEffect(() => {
    const next = createStore(tier)
    setStore(next)
    let alive = true
    void next.tryRestore().then((st) => {
      if (!alive) return
      setStatus(st)
      if (st.state === 'ready') void refresh(next)
    })
    return () => {
      alive = false
    }
  }, [tier, refresh])

  const activate = useCallback(async () => {
    if (!store) return
    const st = await store.init()
    setStatus(st)
    if (st.state === 'ready') await refresh(store)
  }, [store, refresh])

  const saveCard = useCallback(
    async (card: Card, message: string) => {
      if (!store) return
      await store.save(card)
      await refresh(store)
      setNotice(message)
      window.setTimeout(() => setNotice(null), 4000)
    },
    [store, refresh],
  )

  const removeCard = useCallback(
    async (id: string) => {
      if (!store) return
      await store.remove(id)
      await refresh(store)
      setNotice('已删除这张卡对应的文件')
      window.setTimeout(() => setNotice(null), 4000)
    },
    [store, refresh],
  )

  /** 导入只写回真正有变化的卡，避免整库重写。 */
  const importCards = useCallback(
    async (raw: string): Promise<ImportResult | null> => {
      if (!store) return null
      const existing = await store.list()
      const result = parseImport(raw, existing)
      const before = new Map(existing.map((c) => [c.id, cardFingerprint(c)]))
      for (const card of result.cards) {
        if (before.get(card.id) !== cardFingerprint(card)) await store.save(card)
      }
      await refresh(store)
      return result
    },
    [store, refresh],
  )

  if (status.state !== 'ready' || !onboarded) {
    return (
      <div className="shell">
        <Header route={route} onNavigate={navigate} disabled />
        <main className="main">
          <GatePage
            caps={caps}
            status={status}
            tier={tier}
            ready={status.state === 'ready'}
            onActivate={activate}
            onWelcome={() => {
              finishOnboarding()
              navigate('#/write')
            }}
          />
        </main>
        <Footer />
      </div>
    )
  }

  const reviewTarget = route.name === 'review' ? cards.find((c) => c.id === route.id) : undefined

  return (
    <div className="shell">
      <Header route={route} onNavigate={navigate} />
      {notice && <div className="toast" role="status">{notice}</div>}
      <main className="main">
        {route.name === 'list' && (
          <ListPage cards={cards} tier={tier} storeLabel={store?.label ?? ''} onNavigate={navigate} onRemove={removeCard} />
        )}
        {route.name === 'write' && <WritePage onSave={saveCard} />}
        {route.name === 'review' && reviewTarget && (
          <ReviewPage card={reviewTarget} onSave={saveCard} onBack={() => navigate('#/')} />
        )}
        {route.name === 'review' && !reviewTarget && (
          <section className="empty">
            <h2>找不到这张卡</h2>
            <p>它可能已经被删除，或者当前存储位置里没有它。</p>
            <button className="btn" type="button" onClick={() => navigate('#/')}>
              回到清单
            </button>
          </section>
        )}
        {route.name === 'data' && (
          <DataPage
            cards={cards}
            tier={tier}
            caps={caps}
            storeLabel={store?.label ?? ''}
            onChangeTier={(next) => {
              setTier(next)
              navigate('#/data')
            }}
            onReload={async () => {
              if (store) await refresh(store)
            }}
            onImport={importCards}
          />
        )}
      </main>
      <Footer />
    </div>
  )
}

function Header({
  route,
  onNavigate,
  disabled = false,
}: {
  route: Route
  onNavigate: (path: string) => void
  disabled?: boolean
}) {
  const items: { key: Route['name']; label: string; path: string }[] = [
    { key: 'list', label: '清单', path: '#/' },
    { key: 'write', label: '写一张', path: '#/write' },
    { key: 'data', label: '数据', path: '#/data' },
  ]
  return (
    <header className="header">
      <div className="header-inner">
        <a className="brand" href="#/" onClick={() => onNavigate('#/')}>
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="brand-text">
            <strong>reframe-cards</strong>
            <em>五格，七天后再看</em>
          </span>
        </a>
        <nav className="nav" aria-label="主导航">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              className={route.name === item.key || (item.key === 'list' && route.name === 'review') ? 'nav-btn is-active' : 'nav-btn'}
              disabled={disabled}
              onClick={() => onNavigate(item.path)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <CrisisBar />
      <p className="footer-note">
        本工具不提供心理诊断、评估或疗愈建议。数据只存在你的设备上，不上传、不入库、无账号。
      </p>
    </footer>
  )
}
