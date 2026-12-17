export function csvCell(value: unknown) {
  const s = value === null || value === undefined ? '' : String(value)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function tableToCsv(title: string, columns: readonly string[], rows: readonly object[]) {
  const lines: string[] = [title, columns.join(',')]
  for (const row of rows) lines.push(columns.map(column => csvCell(Reflect.get(row, column))).join(','))
  return lines.join('\r\n') + '\r\n\r\n'
}

export function nowFileStamp() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}
