import { useState } from 'react'

export function ShareButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Copy result')

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${text}\n${location.href}`)
      setLabel('Copied')
    } catch {
      setLabel("Couldn't copy")
    }
    setTimeout(() => setLabel('Copy result'), 2000)
  }

  return (
    <button type="button" onClick={copy}>
      {label}
    </button>
  )
}
