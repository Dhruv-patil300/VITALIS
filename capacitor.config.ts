import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.vitalis.app',
  appName: 'VITALIS',
  webDir: 'dist',
  // HTTP is enabled only for the debug sync command; release sync leaves it disabled.
  android: { allowMixedContent: process.env.VITALIS_ANDROID_ALLOW_HTTP === 'true' },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#071915',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#f8faf7',
    },
    Camera: { saveToGallery: false, correctOrientation: true },
  },
}

export default config
