import { App as NativeApp } from '@capacitor/app'
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'
import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'

export async function installAndroidBackHandler(handler: () => void): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => undefined
  const listener = await NativeApp.addListener('backButton', handler)
  return () => { void listener.remove() }
}

export async function exitAndroidApp(): Promise<void> {
  if (Capacitor.isNativePlatform()) await NativeApp.exitApp()
}

export async function captureSkinPhoto(): Promise<string> {
  const photo = await Camera.getPhoto({ quality: 75, allowEditing: false, resultType: CameraResultType.Uri, source: CameraSource.Prompt, saveToGallery: false })
  if (!photo.webPath) throw new Error('No photo was returned.')
  return photo.webPath
}

export async function enableAndroidNotifications(): Promise<'enabled' | 'denied' | 'unavailable'> {
  if (!Capacitor.isNativePlatform()) return 'unavailable'
  const permission = await PushNotifications.requestPermissions()
  if (permission.receive !== 'granted') return 'denied'
  await PushNotifications.addListener('registration', token => window.dispatchEvent(new CustomEvent('vitalis:push-token', { detail: token.value })))
  await PushNotifications.addListener('registrationError', error => window.dispatchEvent(new CustomEvent('vitalis:push-error', { detail: error })))
  await PushNotifications.register()
  return 'enabled'
}
