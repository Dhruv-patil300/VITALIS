import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const command = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const result = spawnSync(command, ['cap', 'sync', 'android'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, VITALIS_ANDROID_ALLOW_HTTP: 'true' },
})
if (result.status !== 0) process.exit(result.status ?? 1)

const manifestPath = 'android/app/src/debug/AndroidManifest.xml'
mkdirSync(dirname(manifestPath), { recursive: true })
if (!existsSync(manifestPath)) {
  writeFileSync(manifestPath, '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:usesCleartextTraffic="true" /></manifest>\n')
} else {
  const manifest = readFileSync(manifestPath, 'utf8')
  if (!manifest.includes('usesCleartextTraffic')) {
    writeFileSync(manifestPath, manifest.replace(/<application\b/, '<application android:usesCleartextTraffic="true"'))
  }
}
