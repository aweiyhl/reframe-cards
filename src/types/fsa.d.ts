/**
 * File System Access API 的类型补充。
 * TS 内置 DOM lib 对 picker 与 permission 方法的覆盖不完整，这里只声明本项目用到的部分。
 */

export type PickerMode = 'read' | 'readwrite'

export interface WellKnownDirectoryOptions {
  mode?: PickerMode
  id?: string
  startIn?: string
}

declare global {
  interface Window {
    showDirectoryPicker?: (
      options?: WellKnownDirectoryOptions,
    ) => Promise<FileSystemDirectoryHandle>
  }

  interface FileSystemHandle {
    queryPermission?(descriptor?: { mode?: PickerMode }): Promise<PermissionState>
    requestPermission?(descriptor?: { mode?: PickerMode }): Promise<PermissionState>
  }

  interface FileSystemDirectoryHandle {
    values?(): AsyncIterable<FileSystemHandle>
  }
}

export {}
