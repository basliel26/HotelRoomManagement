export * from './types'
export * from './validation'

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(checkIn.slice(0, 10) + 'T00:00:00')
  const b = new Date(checkOut.slice(0, 10) + 'T00:00:00')
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000)
  return Math.max(1, diff)
}

export function calcTotal(dailyRate: number, checkIn: string, checkOut: string): number {
  return dailyRate * nightsBetween(checkIn, checkOut)
}

export function isOverdue(expectedCheckOut: string, now = new Date()): boolean {
  const today = now.toISOString().slice(0, 10)
  const expected = expectedCheckOut.slice(0, 10)
  if (expected < today) return true
  if (expected === today && now.getHours() >= 12) return true
  return false
}
