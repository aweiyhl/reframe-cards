/** 极简 hash 路由。没有路由库，避免多一个依赖。 */

export function navigate(path: string): void {
  window.location.hash = path
}
