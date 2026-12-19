import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const proxyTarget = env.IOMSTO_API_PROXY_TARGET?.trim()
  if (proxyTarget && !/^https?:\/\//i.test(proxyTarget)) {
    throw new Error('IOMSTO_API_PROXY_TARGET must use HTTP or HTTPS.')
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      strictPort: true,
      port: 3000,
      ...(proxyTarget ? { proxy: { '/api': { target: proxyTarget, changeOrigin: true } } } : {}),
    },
  }
})
