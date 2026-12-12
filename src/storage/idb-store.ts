/**
 * 最低兜底层：IndexedDB。
 * 当浏览器连 OPFS 都不提供时使用（老旧内核、部分 WebView）。
 * 数据仍然只在本机，但完全不落成文件，必须靠导出取走。
 */

import { isDue, type Card } from '../model/card'
import { CARDS_STORE, idbDelete, idbGetAll, idbPut } from './idb-util'
import type { CardStore, StoreStats, StoreStatus } from './types'

export class IdbStore implements CardStore {
  readonly tier = 'idb' as const
  readonly label = '浏览器本地数据库（请定期导出备份）'
  readonly requiresUserGesture = false

  private current: StoreStatus = { state: 'uninitialized' }

  status(): StoreStatus {
    return this.current
  }

  async tryRestore(): Promise<StoreStatus> {
    return this.init()
  }

  async init(): Promise<StoreStatus> {
    try {
      await idbGetAll<Card>(CARDS_STORE)
      this.current = { state: 'ready' }
    } catch {
      this.current = { state: 'error', message: '本地数据库打不开，请换浏览器' }
    }
    return this.current
  }

  async list(): Promise<Card[]> {
    const cards = await idbGetAll<Card>(CARDS_STORE)
    return cards.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async save(card: Card): Promise<void> {
    await idbPut(CARDS_STORE, card)
  }

  async remove(id: string): Promise<void> {
    await idbDelete(CARDS_STORE, id)
  }

  async stats(): Promise<StoreStats> {
    const cards = await this.list()
    const now = new Date()
    return {
      total: cards.length,
      due: cards.filter((c) => !c.review && isDue(c, now)).length,
      reviewed: cards.filter((c) => Boolean(c.review)).length,
    }
  }
}
