export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export const formatDate = (iso: string) => dates.format(new Date(iso))

/** The short label on a file, such as PDF. */
export function fileLabel(name: string): string {
  const dot = name.lastIndexOf('.')
  const ending = dot > 0 ? name.slice(dot + 1) : ''
  return ending && ending.length <= 4 ? ending.toUpperCase() : 'FILE'
}

/** Groups files by kind, so each kind gets its own label color. */
export function fileKind(contentType: string): string {
  if (contentType === 'application/pdf') return 'pdf'
  const group = contentType.split('/')[0]
  return ['image', 'video', 'audio', 'text'].includes(group) ? group : 'other'
}
