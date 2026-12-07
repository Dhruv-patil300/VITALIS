import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

let apiBase = process.env.VITE_API_BASE_URL
if (!apiBase) {
  const envPath = existsSync('.env.android') ? '.env.android' : '.env.android.example'
  const contents = readFileSync(envPath, 'utf8')
  apiBase = contents.match(/^\s*VITE_API_BASE_URL\s*=\s*["']?([^\r\n"']+)/m)?.[1]?.trim()
}

if (!apiBase) {
  console.error('Set VITE_API_BASE_URL in .env.android before building the Android web bundle.')
  process.exit(1)
}

const command = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const result = spawnSync(command, ['vite', 'build', '--mode', 'android'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, VITE_API_BASE_URL: apiBase },
})
process.exit(result.status ?? 1)
