/**
 * 能力检测与适配器工厂。
 * 这里的检测结果是界面文案的依据，界面据此诚实告知数据会落在哪里。
 */

import { FsaDirStore } from './fsa-dir'
import { IdbStore } from './idb-store'
import { OpfsStore } from './opfs'
import type { CardStore, StoreTier } from './types'

export type Capabilities = {
  fsaDir: boolean
  opfs: boolean
  /** 桌面 Chromium 上，授权可以跨会话记住 */
  persistentHandle: boolean
  preferred: StoreTier
}

export function detectCapabilities(): Capabilities {
  const hasWindow = typeof window !== 'undefined'
  const fsaDir = hasWindow && typeof window.showDirectoryPicker === 'function'
  const opfs =
    typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function'
  // Chrome 122+ 才支持「每次访问都允许」，用 userAgent 粗判不足以支撑承诺，
  // 这里只在桌面 Chromium 上给 true，具体仍以运行时 queryPermission 结果为准。
  const isDesktopChromium = fsaDir && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  return {
    fsaDir,
    opfs,
    persistentHandle: isDesktopChromium,
    preferred: fsaDir ? 'fsa-dir' : opfs ? 'opfs' : 'idb',
  }
}

export function createStore(tier: StoreTier): CardStore {
  switch (tier) {
    case 'fsa-dir':
      return new FsaDirStore()
    case 'opfs':
      return new OpfsStore()
    default:
      return new IdbStore()
  }
}

export type { CardStore, StoreStats, StoreStatus, StoreTier } from './types'
export { FsaDirStore } from './fsa-dir'
export { OpfsStore } from './opfs'
export { IdbStore } from './idb-store'
