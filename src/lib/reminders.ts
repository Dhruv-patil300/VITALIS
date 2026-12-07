/** Show a notification through the service worker when possible (Android needs it). */
export async function showReminder(title: string, body: string): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration()
      if (registration?.showNotification) {
        const icon = `${import.meta.env.BASE_URL}vitalis-icon-192.png`
        await registration.showNotification(title, { body, icon, badge: icon })
        return
      }
    }
  } catch {
    // fall through to the page-level notification
  }
  try {
    new Notification(title, { body })
  } catch {
    // Notifications are simply unavailable here.
  }
}

export async function requestNotificationPermission(): Promise<'granted' | 'denied' | 'unavailable'> {
  if (typeof Notification === 'undefined') return 'unavailable'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  try {
    const permission = await Notification.requestPermission()
    return permission === 'granted' ? 'granted' : 'denied'
  } catch {
    return 'unavailable'
  }
}
