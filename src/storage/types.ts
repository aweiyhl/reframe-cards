/**
 * 存储适配器的统一契约。
 * 三层实现必须行为一致，界面层不感知具体层。
 */

import type { Card } from '../model/card'

export type StoreTier = 'fsa-dir' | 'opfs' | 'idb'

export type StoreStatus =
  | { state: 'uninitialized' }
  | { state: 'needs-gesture'; reason: string }
  | { state: 'ready' }
  | { state: 'error'; message: string }

export type StoreStats = {
  total: number
  due: number
  reviewed: number
}

export interface CardStore {
  readonly tier: StoreTier
  /** 面向用户的一句话说明，写清数据落在哪里 */
  readonly label: string
  /** 是否必须由用户点击触发初始化 */
  readonly requiresUserGesture: boolean

  status(): StoreStatus
  /** 由用户手势触发；FSA 层会弹目录选择器或权限请求 */
  init(): Promise<StoreStatus>
  /** 静默尝试恢复上次的授权，不弹任何对话框 */
  tryRestore(): Promise<StoreStatus>

  list(): Promise<Card[]>
  save(card: Card): Promise<void>
  remove(id: string): Promise<void>
  stats(): Promise<StoreStats>
}
