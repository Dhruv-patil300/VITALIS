import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'

const mode = process.argv[2] === 'release' ? 'release' : 'debug'
const envPath = mode === 'release' ? '.env.production' : '.env.android'
const fallbackPath = mode === 'debug' ? '.env.android.example' : undefined

function readValue(path, key) {
  if (!path || !existsSync(path)) return undefined
  return readFileSync(path, 'utf8').match(new RegExp(`^\\s*${key}\\s*=\\s*["']?([^\\r\\n"']+)`, 'm'))?.[1]?.trim()
}

const apiBase = process.env.VITE_API_BASE_URL?.trim() || readValue(envPath, 'VITE_API_BASE_URL') || readValue(fallbackPath, 'VITE_API_BASE_URL')
if (!apiBase || !(mode === 'release' ? /^https:\/\//i.test(apiBase) && !/example\.com/i.test(apiBase) : /^https?:\/\//i.test(apiBase))) {
  console.error(`Android ${mode} build needs VITE_API_BASE_URL configured in ${envPath}.`)
  process.exit(1)
}

if (mode === 'release') {
  const store = process.env.VITALIS_SIGNING_STORE_FILE
  const required = ['VITALIS_SIGNING_STORE_PASSWORD', 'VITALIS_SIGNING_KEY_ALIAS', 'VITALIS_SIGNING_KEY_PASSWORD']
  if (!store || !isAbsolute(store) || !existsSync(resolve(store)) || required.some(key => !process.env[key])) {
    console.error('Signed release builds need an absolute VITALIS_SIGNING_STORE_FILE path and VITALIS_SIGNING_STORE_PASSWORD, VITALIS_SIGNING_KEY_ALIAS, and VITALIS_SIGNING_KEY_PASSWORD in the environment.')
    process.exit(1)
  }
}
