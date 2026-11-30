const zone = 'Asia/Jakarta'
export const formatDateTime = (value?: string | null) => value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: zone }).format(new Date(value)) + ' WIB' : '—'
export const formatTime = (value?: string | null) => value ? new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: zone }).format(new Date(value)).replace(/\./g, ':') : '—'
export const relativeTime = (value?: string | null) => {
  if (!value) return 'Belum pernah'
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' })
  if (Math.abs(seconds) < 60) return rtf.format(seconds, 'second')
  const minutes = Math.round(seconds / 60)
  if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute')
  return rtf.format(Math.round(minutes / 60), 'hour')
}
export const titleize = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase())
export const roleLabel = (role: string) => ({ driver: 'Pengemudi', guard: 'Pengawal', custodian: 'Kustodian' }[role] || role)
export const compactNumber = (value: number) => new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(value)
