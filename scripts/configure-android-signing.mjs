import { readFileSync, writeFileSync } from 'node:fs'

const path = 'android/app/build.gradle'
let gradle
try { gradle = readFileSync(path, 'utf8') }
catch { console.error('Android Gradle app project is missing. Run npm run android:add first.'); process.exit(1) }

if (!gradle.includes('signingConfig signingConfigs.release')) {
  const signing = `    signingConfigs {\n        release {\n            storeFile file(System.getenv('VITALIS_SIGNING_STORE_FILE'))\n            storePassword System.getenv('VITALIS_SIGNING_STORE_PASSWORD')\n            keyAlias System.getenv('VITALIS_SIGNING_KEY_ALIAS')\n            keyPassword System.getenv('VITALIS_SIGNING_KEY_PASSWORD')\n        }\n    }\n\n`
  if (!gradle.includes('signingConfigs {')) {
    gradle = gradle.replace(/android\s*\{/, match => `${match}\n${signing}`)
  }
  const releaseBuildType = /(buildTypes\s*\{\s*release\s*\{)/
  if (!releaseBuildType.test(gradle)) {
    console.error('Could not find the Android release build type; refusing to alter an unfamiliar Gradle file.')
    process.exit(1)
  }
  gradle = gradle.replace(releaseBuildType, '$1\n            signingConfig signingConfigs.release')
  writeFileSync(path, gradle)
}
