/**
 * Tier A：用户自选文件夹，每次练习写一个真实的 .md 文件。
 * 仅 Chromium 桌面端可用，权限可以持久（Chrome 122+ 的「每次访问都允许」）。
 */

import { isDue, type Card } from '../model/card'
import { fileNameFor, fromMarkdown, toMarkdown } from '../model/markdown'
import { META_STORE, idbDelete, idbGet, idbPut } from './idb-util'
import type { CardStore, StoreStats, StoreStatus } from './types'

const HANDLE_KEY = 'dir-handle'

type PersistedHandle = { key: string; handle: FileSystemDirectoryHandle }

async function listFileHandles(dir: FileSystemDirectoryHandle): Promise<FileSystemFileHandle[]> {
  const out: FileSystemFileHandle[] = []
  const iterator = dir.values?.()
  if (!iterator) return out
  for await (const handle of iterator) {
    if (handle.kind === 'file' && handle.name.toLowerCase().endsWith('.md')) {
      out.push(handle as FileSystemFileHandle)
    }
  }
  return out
}

async function queryPermission(handle: FileSystemDirectoryHandle): Promise<PermissionState> {
  if (typeof handle.queryPermission !== 'function') return 'prompt'
  try {
    return await handle.queryPermission({ mode: 'readwrite' })
  } catch {
    return 'prompt'
  }
}

async function requestPermission(handle: FileSystemDirectoryHandle): Promise<PermissionState> {
  if (typeof handle.requestPermission !== 'function') return 'denied'
  try {
    return await handle.requestPermission({ mode: 'readwrite' })
  } catch {
    return 'denied'
  }
}

export class FsaDirStore implements CardStore {
  readonly tier = 'fsa-dir' as const
  readonly label = '你选的文件夹（每次练习生成一个 .md 文件）'
  readonly requiresUserGesture = true

  private dir: FileSystemDirectoryHandle | null = null
  private byId = new Map<string, string>()
  private current: StoreStatus = { state: 'uninitialized' }

  status(): StoreStatus {
    return this.current
  }

  /** 静默恢复：只查询权限，不弹窗。 */
  async tryRestore(): Promise<StoreStatus> {
    try {
      const saved = await idbGet<PersistedHandle>(META_STORE, HANDLE_KEY)
      if (!saved?.handle) {
        this.current = { state: 'needs-gesture', reason: '还没有选过文件夹' }
        return this.current
      }
      const permission = await queryPermission(saved.handle)
      if (permission === 'granted') {
        this.dir = saved.handle
        this.current = { state: 'ready' }
      } else {
        this.dir = saved.handle
        this.current = { state: 'needs-gesture', reason: '需要你点一下，继续使用上次那个文件夹' }
      }
    } catch {
      this.current = { state: 'needs-gesture', reason: '还没有选过文件夹' }
    }
    return this.current
  }

  /** 用户手势触发：优先续用上次的句柄，否则弹目录选择器。 */
  async init(): Promise<StoreStatus> {
    try {
      if (this.dir) {
        const permission = await requestPermission(this.dir)
        if (permission === 'granted') {
          this.current = { state: 'ready' }
          return this.current
        }
      }

      const saved = await idbGet<PersistedHandle>(META_STORE, HANDLE_KEY)
      if (saved?.handle) {
        const granted = await requestPermission(saved.handle)
        if (granted === 'granted') {
          this.dir = saved.handle
          this.current = { state: 'ready' }
          return this.current
        }
      }

      if (typeof window.showDirectoryPicker !== 'function') {
        this.current = { state: 'error', message: '这个浏览器不支持选择文件夹' }
        return this.current
      }

      const picked = await window.showDirectoryPicker({ mode: 'readwrite', id: 'reframe-cards' })
      await idbPut<PersistedHandle>(META_STORE, { key: HANDLE_KEY, handle: picked })
      this.dir = picked
      this.current = { state: 'ready' }
      return this.current
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        this.current = { state: 'needs-gesture', reason: '你取消了选择文件夹' }
        return this.current
      }
      this.current = { state: 'error', message: '无法访问文件夹，请重试' }
      return this.current
    }
  }

  private requireDir(): FileSystemDirectoryHandle {
    if (!this.dir) throw new Error('文件夹尚未授权')
    return this.dir
  }

  async list(): Promise<Card[]> {
    const dir = this.requireDir()
    this.byId.clear()
    const cards: Card[] = []

    for (const handle of await listFileHandles(dir)) {
      try {
        const text = await (await handle.getFile()).text()
        const card = fromMarkdown(text)
        if (card) {
          cards.push(card)
          this.byId.set(card.id, handle.name)
        }
      } catch {
        // 单个文件读不出来不影响整体列表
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

  /** 供「换个文件夹」使用：清掉记住的句柄。 */
  async forget(): Promise<void> {
    this.dir = null
    this.byId.clear()
    this.current = { state: 'uninitialized' }
    await idbDelete(META_STORE, HANDLE_KEY)
  }
}
