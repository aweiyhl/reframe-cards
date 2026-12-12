import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 零网络约束的构建侧落实：
// - 不用任何外部资源插件（无 CDN 字体、无外部图标）
// - base 用相对路径，产物可以直接放进任意静态目录／本地打开
// - 不生成 sourcemap，避免把源码结构随产物分发
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 8192,
    cssCodeSplit: false,
    // Vite 默认会注入一段 modulepreload polyfill，里面含一处 fetch() 调用。
    // 关掉它，产物里就不存在任何 fetch 字样。现代浏览器都原生支持 modulepreload，
    // 旧浏览器只是少一次预加载优化，资源仍会正常加载。
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  server: {
    port: 5173,
  },
})
