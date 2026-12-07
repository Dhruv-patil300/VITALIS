import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const wrapper = process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'
const gradlePath = resolve('android', wrapper)
if (!existsSync(gradlePath)) {
  console.error('Android project or Gradle wrapper is missing. Install Capacitor dependencies, run npm run android:add, then retry.')
  process.exit(1)
}
const sdkPath = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT
if (!sdkPath || !existsSync(sdkPath)) {
  console.error('Android SDK is missing. Install Android Studio/SDK, set ANDROID_HOME (or ANDROID_SDK_ROOT), then retry.')
  process.exit(1)
}
const result = spawnSync(gradlePath, process.argv.slice(2), { cwd: 'android', stdio: 'inherit', shell: process.platform === 'win32' })
process.exit(result.status ?? 1)
