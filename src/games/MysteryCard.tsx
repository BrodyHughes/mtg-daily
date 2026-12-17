import type { ReactNode } from 'react'
import { ATTRIBUTES, compareCards, type Attribute, type Clue } from '../lib/compare.ts'
import { cardImage } from '../lib/images.ts'
import type { Card, Puzzle } from '../lib/types.ts'
import { CardSearch } from './CardSearch.tsx'
import { Result } from './Result.tsx'
import { usePlay } from './usePlay.ts'

const MAX_GUESSES = 6

const HINTS = {
  letter: 'first letter',
  words: 'first words of the rules',
  text: 'full rules text',
  art: 'art',
}
type Hint = keyof typeof HINTS

const LABELS: Record<Attribute, string> = {
  manaValue: 'Mana value',
  colors: 'Color',
  types: 'Type',
  subtypes: 'Subtype',
  rarity: 'Rarity',
  power: 'Power',
  toughness: 'Toughness',
  year: 'First printed',
}
const COLORS: Record<string, string> = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' }
const EMOJI = { hit: '🟩', partial: '🟨', miss: '⬛' }

function show(card: Card, attribute: Attribute): string {
  if (attribute === 'colors') return card.colors.map((c) => COLORS[c]).join(', ') || 'Colorless'
  if (attribute === 'rarity') return card.rarity[0].toUpperCase() + card.rarity.slice(1)
  const value = card[attribute]
  return Array.isArray(value) ? value.join(' ') || 'None' : String(value ?? 'None')
}

/** What the guesses so far have proven about one attribute of the answer. */
function known(attribute: Attribute, guesses: Card[], answer: Card): string | null {
  const clues = guesses.map((g) => compareCards(g, answer)[attribute])
  if (clues.some((c) => c.result === 'hit')) return show(answer, attribute)

  if (attribute === 'colors' || attribute === 'types' || attribute === 'subtypes') {
    const found = answer[attribute].filter((v) => guesses.some((g) => g[attribute].includes(v)))
    if (!found.length) return null
    return `${found.map((v) => (attribute === 'colors' ? COLORS[v] : v)).join(' ')} …`
  }

  const bounds = (arrow: Clue['arrow']) =>
    guesses.filter((_, i) => clues[i].arrow === arrow).map((g) => Number(g[attribute]))
  const above = bounds('up')
  const below = bounds('down')
  if (above.length && below.length) {
    const [low, high] = [Math.max(...above) + 1, Math.min(...below) - 1]
    return low === high ? String(low) : `${low}–${high}`
  }
  if (above.length) return `over ${Math.max(...above)}`
  if (below.length) return `under ${Math.min(...below)}`
  return null
}

function RulesText({ text }: { text: string }) {
  return text.split('\n').map((line, i) => (
    <p key={i}>
      {line.split(/(\{[^}]+\})/).map((part, j) =>
        part.startsWith('{') ? (
          <span key={j} className="symbol">
            {part.slice(1, -1)}
          </span>
        ) : (
          part
        ),
      )}
    </p>
  ))
}

type Props = {
  /** Missing for random rounds. */
  daily?: { date: string; number: number }
  cards: Map<string, Card>
  puzzle: Puzzle['mystery']
  actions: ReactNode
}

export function MysteryCard({ daily, cards, puzzle, actions }: Props) {
  const { guesses: names, outcome, hints, addGuess, addHint, streak } = usePlay<string>('mystery', daily?.date)
  const answer = cards.get(puzzle.name)!
  const guesses = names.flatMap((n) => cards.get(n) ?? [])
  const slot = (attribute: Attribute, prefix = '') => {
    const value = known(attribute, guesses, answer)
    return (
      <span className={value ? 'slot' : 'slot hidden-slot'} title={LABELS[attribute]}>
        {prefix}
        {value ?? '?'}
      </span>
    )
  }
  const words = puzzle.text.split(/\s+/)
  const ladder = (Object.keys(HINTS) as Hint[]).filter((h) => h !== 'words' || words.length > 3)
  const shownHints = ladder.slice(0, hints)
  const nextHint = ladder[hints]
  const left = MAX_GUESSES - names.length

  const shareText = [
    `MTG Daily: Mystery Card #${daily?.number} ${outcome === 'won' ? names.length : 'X'}/${MAX_GUESSES}${hints ? `, ${hints} ${hints === 1 ? 'hint' : 'hints'}` : ''}`,
    ...guesses.map((g) => {
      const clues = compareCards(g, answer)
      return ATTRIBUTES.map((a) => EMOJI[clues[a].result]).join('')
    }),
  ].join('\n')

  return (
    <div className="mystery">
      <section className="mystery-card" aria-label="Mystery card">
        {outcome ? (
          <img className="card-image" src={cardImage(answer.scryfallId, 'large')} alt={answer.name} width={672} height={936} />
        ) : (
          <div className="frame">
            <div className="frame-bar">
              {shownHints.includes('letter') ? (
                <span className="slot">{answer.name[0]}…</span>
              ) : (
                <span className="slot hidden-slot">?????</span>
              )}
              {slot('manaValue', 'MV ')}
            </div>
            <div className="frame-art">
              {shownHints.includes('art') ? (
                <img src={cardImage(answer.scryfallId, 'art_crop')} alt="Art from the mystery card" />
              ) : (
                <span>Art hidden</span>
              )}
            </div>
            <div className="frame-bar">
              <span>
                {slot('types')}
                {' / '}
                {slot('subtypes')}
              </span>
              {slot('rarity')}
            </div>
            <div className="frame-text">
              {shownHints.includes('text') ? (
                <RulesText text={puzzle.text} />
              ) : shownHints.includes('words') ? (
                <RulesText text={`${words.slice(0, 3).join(' ')} …`} />
              ) : (
                <p className="locked">Rules text hidden</p>
              )}
            </div>
            <div className="frame-foot">
              <span>
                Color {slot('colors')}
              </span>
              <span>
                First printed {slot('year')}
              </span>
              <span>
                P/T {slot('power')} /{' '}
                {slot('toughness')}
              </span>
            </div>
          </div>
        )}
        {!outcome && shownHints.includes('art') && (
          <p className="credit">Art by {answer.artist}. ™ & © Wizards of the Coast</p>
        )}
      </section>

      <section className="play">
        <h1>{daily ? `Mystery Card #${daily.number}` : 'Random Mystery Card'}</h1>
        {outcome ? (
          <Result streak={streak} shareText={daily && shareText}>
            {outcome === 'won' ? `Got it in ${names.length}.` : 'Out of guesses.'} It was <b>{answer.name}</b>.
          </Result>
        ) : (
          <>
            <p>
              Name the card. Anything your guess has in common with it fills in. {left} {left === 1 ? 'guess' : 'guesses'}{' '}
              left.
            </p>
            <CardSearch
              names={[...cards.keys()].filter((n) => !names.includes(n))}
              onPick={(name) => addGuess(name, name === answer.name, MAX_GUESSES)}
            />
          </>
        )}
        <div className="actions">
          {!outcome && nextHint && (
            <button type="button" className="secondary" onClick={addHint}>
              Hint: {HINTS[nextHint]}
            </button>
          )}
          {actions}
        </div>
        <ol className="guesses">
          {guesses.toReversed().map((g) => {
            const clues = compareCards(g, answer)
            return (
              <li key={g.name}>
                <h2>{g.name}</h2>
                <dl>
                  {ATTRIBUTES.map((a) => {
                    const { result, arrow } = clues[a]
                    return (
                      <div key={a} className={result}>
                        <dt>{LABELS[a]}</dt>
                        <dd>
                          {show(g, a)}
                          {arrow && (
                            <span role="img" aria-label={arrow === 'up' ? 'answer is higher' : 'answer is lower'}>
                              {arrow === 'up' ? ' ↑' : ' ↓'}
                            </span>
                          )}
                          <span className="sr-only"> ({result})</span>
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
