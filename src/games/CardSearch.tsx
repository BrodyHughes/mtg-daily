import { useId, useState, type KeyboardEvent } from 'react'
import { searchCards } from '../lib/search.ts'

type Props = { names: string[]; onPick: (name: string) => void }

export function CardSearch({ names, onPick }: Props) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const matches = searchCards(names, query)

  function choose(name: string) {
    onPick(name)
    setQuery('')
    setActive(0)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') setQuery('')
    if (!matches.length) return
    if (e.key === 'ArrowDown') setActive((active + 1) % matches.length)
    else if (e.key === 'ArrowUp') setActive((active - 1 + matches.length) % matches.length)
    else if (e.key === 'Enter') choose(matches[active])
    else return
    e.preventDefault()
  }

  return (
    <div className="search">
      <input
        role="combobox"
        aria-label="Guess a card"
        aria-expanded={matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={matches.length ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Guess a card"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
      />
      <ul id={listId} role="listbox" aria-label="Matching cards" hidden={!matches.length}>
        {matches.map((name, i) => (
          <li
            key={name}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(name)}
          >
            {name}
          </li>
        ))}
      </ul>
      {query.trim().length > 1 && !matches.length && <p className="no-match">No card by that name in the pool.</p>}
    </div>
  )
}
