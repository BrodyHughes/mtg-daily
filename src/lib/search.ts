const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\p{M}'’,.]/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .toLowerCase()
    .trim()

const compact = (s: string) => s.replaceAll(' ', '')

export function searchCards(names: string[], query: string, limit = 8): string[] {
  const q = normalize(query)
  if (q.length < 2) return []
  const starts: string[] = []
  const contains: string[] = []
  for (const name of names) {
    const n = normalize(name)
    if (n.startsWith(q)) starts.push(name)
    else if (compact(n).includes(compact(q))) contains.push(name)
  }
  const byLength = (a: string, b: string) => a.length - b.length
  return [...starts.sort(byLength), ...contains.sort(byLength)].slice(0, limit)
}
