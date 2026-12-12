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
  /** 用 file:// 双击打开的单文件版。此时 OPFS 必然抛 SecurityError，只能走 IndexedDB */
  isLocalFile: boolean
  preferred: StoreTier
}

export function detectCapabilities(): Capabilities {
  const hasWindow = typeof window !== 'undefined'
  const isLocalFile = hasWindow && window.location.protocol === 'file:'
  // file:// 下 showDirectoryPicker 虽然存在，但授权行为各版本不一致，
  // 不作为默认路径，交给用户主动选择。
  const fsaDir = hasWindow && !isLocalFile && typeof window.showDirectoryPicker === 'function'
  // 已实测：file:// 下 OPFS 的 getDirectory() 抛 SecurityError，必须排除。
  const opfs =
    !isLocalFile &&
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function'
  // Chrome 122+ 才支持「每次访问都允许」，用 userAgent 粗判不足以支撑承诺，
  // 这里只在桌面 Chromium 上给 true，具体仍以运行时 queryPermission 结果为准。
  const isDesktopChromium = fsaDir && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  return {
    fsaDir,
    opfs,
    persistentHandle: isDesktopChromium,
    isLocalFile,
    preferred: isLocalFile ? 'idb' : fsaDir ? 'fsa-dir' : opfs ? 'opfs' : 'idb',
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
