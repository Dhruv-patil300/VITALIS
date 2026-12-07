import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => ({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/VITALIS/' : '/',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@vitalis/mobile': fileURLToPath(new URL(mode === 'android' ? './src/lib/mobile.android.ts' : './src/lib/mobile.ts', import.meta.url)) } },
  server: { proxy: { '/api': { target: 'http://localhost:8000', changeOrigin: false } } },
}))
