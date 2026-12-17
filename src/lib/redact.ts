/** Replaces a card's own name (and a legend's short name) in its rules text. */
export function redactName(text: string, name: string, legendary: boolean): string {
  const faces = name.split(' // ')
  const names = legendary ? [...faces, ...faces.map((f) => f.split(/,| of | the /)[0])] : faces
  return names
    .filter((n) => n.length > 2)
    .reduce((t, n) => {
      const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'gu'), '█████')
    }, text)
}
