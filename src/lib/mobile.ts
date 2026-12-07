export async function installAndroidBackHandler(_handler: () => void): Promise<() => void> {
  return () => undefined
}

export async function exitAndroidApp(): Promise<void> {
  return undefined
}

export async function captureSkinPhoto(): Promise<string> {
  return await new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.setAttribute('capture', 'environment')
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) resolve(URL.createObjectURL(file))
      else reject(new Error('No image selected.'))
    }
    input.click()
  })
}

export async function enableAndroidNotifications(): Promise<'enabled' | 'denied' | 'unavailable'> {
  return 'unavailable'
}
