export const downloadEvent = 'mandala:download'

export function downloadBlob(file: Blob | null, filename: string) {
  let started = false
  try {
    if (!file) return
    const link = document.createElement('a')
    link.download = filename
    link.href = URL.createObjectURL(file)
    setTimeout(() => URL.revokeObjectURL(link.href), 3000)
    link.click()
    started = true
  } finally {
    window.dispatchEvent(new CustomEvent(downloadEvent, { detail: started }))
  }
}

export function download(value: string) {
  downloadBlob(new Blob([value], { type: 'application/json' }), 'mandala-yedek.json')
}
