import { IS_DEMO, demoNotice, isFramed } from './demo'

// Client-side file download: build a Blob, click a temporary link, release the object URL.
// Inside the framed public demo the host's sandbox blocks downloads, so explain that instead.
export function downloadFile(filename, content, mimeType) {
  if (IS_DEMO && isFramed()) {
    demoNotice('download')
    return
  }
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
