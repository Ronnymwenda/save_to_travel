export function formatKSH(amount) {
  if (amount == null || isNaN(amount)) return 'KSH 0'
  return `KSH ${Number(amount).toLocaleString('en-KE')}`
}

export function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1)  return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24)   return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function minTravelDate() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d.toISOString().split('T')[0]
}

export function clampProgress(value) {
  return Math.min(100, Math.max(0, Number(value) || 0))
}

export function tripTypeColor(tripType) {
  const map = {
    beach:     'blue',
    safari:    'amber',
    city:      'purple',
    mountain:  'green',
    cultural:  'amber',
    adventure: 'red',
  }
  return map[tripType] ?? 'gray'
}

const GOAL_PALETTE = ['#22c55e','#3b82f6','#f59e0b','#8b5cf6','#ef4444','#06b6d4']
export function goalColor(index) {
  return GOAL_PALETTE[index % GOAL_PALETTE.length]
}