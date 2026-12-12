/**
 * Tier B / C：Origin Private File System。
 * 所有现代浏览器都支持（Chrome 86+、Firefox 111+、Safari 15.2+），
 * 包括 iOS。文件仍然只在这台设备上，不进云端，但存在浏览器管理的私有目录里，
 * 用户看不到具体文件，需要用导出把内容取出来。
 */

import { isDue, type Card } from '../model/card'
import { fileNameFor, fromMarkdown, toMarkdown } from '../model/markdown'
import type { CardStore, StoreStats, StoreStatus } from './types'

const ROOT_DIR = 'reframe-cards'

export class OpfsStore implements CardStore {
  readonly tier = 'opfs' as const
  readonly label = '浏览器本地私有目录（可随时导出）'
  readonly requiresUserGesture = false

  private dir: FileSystemDirectoryHandle | null = null
  private byId = new Map<string, string>()
  private current: StoreStatus = { state: 'uninitialized' }

  status(): StoreStatus {
    return this.current
  }

  async tryRestore(): Promise<StoreStatus> {
    return this.init()
  }

  async init(): Promise<StoreStatus> {
    try {
      if (typeof navigator.storage?.getDirectory !== 'function') {
        this.current = { state: 'error', message: '这个浏览器不支持本地文件存储' }
        return this.current
      }
      const root = await navigator.storage.getDirectory()
      this.dir = await root.getDirectoryHandle(ROOT_DIR, { create: true })
      this.current = { state: 'ready' }

      // 申请持久化，降低被浏览器回收的概率。失败不影响使用。
      if (typeof navigator.storage.persist === 'function') {
        void navigator.storage.persist().catch(() => undefined)
      }
      return this.current
    } catch {
      this.current = { state: 'error', message: '本地目录打不开，换个浏览器试试' }
      return this.current
    }
  }

  private requireDir(): FileSystemDirectoryHandle {
    if (!this.dir) throw new Error('本地目录尚未就绪')
    return this.dir
  }

  async list(): Promise<Card[]> {
    const dir = this.requireDir()
    this.byId.clear()
    const cards: Card[] = []

    const iterator = dir.values?.()
    if (iterator) {
      for await (const handle of iterator) {
        if (handle.kind !== 'file' || !handle.name.toLowerCase().endsWith('.md')) continue
        try {
          const fileHandle = handle as FileSystemFileHandle
          const text = await (await fileHandle.getFile()).text()
          const card = fromMarkdown(text)
          if (card) {
            cards.push(card)
            this.byId.set(card.id, handle.name)
          }
        } catch {
          // 跳过单个坏文件
        }
      }
    }

    cards.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return cards
  }

  async save(card: Card): Promise<void> {
    const dir = this.requireDir()
    const name = this.byId.get(card.id) ?? fileNameFor(card)
    const handle = await dir.getFileHandle(name, { create: true })
    const writable = await handle.createWritable()
    await writable.write(toMarkdown(card))
    await writable.close()
    this.byId.set(card.id, name)
  }

  async remove(id: string): Promise<void> {
    const dir = this.requireDir()
    const name = this.byId.get(id)
    if (!name) return
    await dir.removeEntry(name)
    this.byId.delete(id)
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
