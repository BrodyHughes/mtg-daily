import { useEffect, useState } from 'react'
import { MysteryCard } from './games/MysteryCard.tsx'
import { RankGame } from './games/RankGame.tsx'
import { dateKey } from './lib/date.ts'
import { makePuzzle } from './lib/puzzle.ts'
import { loadHistory, type GameId } from './lib/storage.ts'
import type { Card, Puzzle, Puzzles } from './lib/types.ts'

const GAMES: { id: GameId; label: string }[] = [
  { id: 'mystery', label: 'Mystery Card' },
  { id: 'salt', label: 'Salt' },
  { id: 'popularity', label: 'Popularity' },
]

type Data = { cards: Map<string, Card>; puzzles: Puzzles }

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json()
}

async function loadData(): Promise<Data> {
  const [cards, puzzles] = await Promise.all([
    fetchJson<Card[]>('./data/cards.json'),
    fetchJson<Puzzles>('./data/puzzles.json'),
  ])
  return { cards: new Map(cards.map((c) => [c.name, c])), puzzles }
}

function gameFromHash(): GameId {
  return GAMES.find((g) => `#${g.id}` === location.hash)?.id ?? 'mystery'
}

export default function App() {
  const [data, setData] = useState<Data>()
  const [failed, setFailed] = useState(false)
  const [game, setGame] = useState(gameFromHash)
  const [date, setDate] = useState(() => dateKey())
  const [today, setToday] = useState(date)
  const [random, setRandom] = useState<{ round: number; puzzle: Puzzle }>()
  const [otherTabSaves, setOtherTabSaves] = useState(0)

  useEffect(() => {
    loadData().then(setData, () => setFailed(true))
  }, [])

  useEffect(() => {
    const onHash = () => {
      setGame(gameFromHash())
      setRandom(undefined)
    }
    const onStorage = () => setOtherTabSaves((n) => n + 1)
    const onVisible = () => {
      setToday(dateKey())
      const play = loadHistory(gameFromHash())[date]
      const unfinished = play && !play.outcome
      if (!unfinished) setDate(dateKey())
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [date])

  function renderGame() {
    if (failed) return <p className="status">Couldn't load today's cards. Try refreshing.</p>
    if (!data) return <p className="status">Loading…</p>
    const puzzle = random?.puzzle ?? data.puzzles[date]
    if (!puzzle) return <p className="status">There's no puzzle for today.</p>

    const newRound = () => {
      const avoid = {
        mystery: new Set(Object.values(data.puzzles).map((p) => p.mystery.name)),
        salt: new Set<string>(),
        popularity: new Set<string>(),
      }
      setRandom({ round: (random?.round ?? 0) + 1, puzzle: makePuzzle([...data.cards.values()], avoid) })
    }
    const actions = (
      <>
        <button type="button" className="secondary" onClick={newRound}>
          {game === 'mystery' ? 'New card' : 'New list'}
        </button>
        {random && (
          <button type="button" className="secondary" onClick={() => setRandom(undefined)}>
            Back to daily
          </button>
        )}
      </>
    )
    const key = random ? `${game}-random-${random.round}` : `${game}-${date}-${otherTabSaves}`
    const number = Object.keys(data.puzzles).sort().indexOf(date) + 1
    const props = { daily: random ? undefined : { date, number }, cards: data.cards, actions }
    return game === 'mystery' ? (
      <MysteryCard key={key} {...props} puzzle={puzzle.mystery} />
    ) : (
      <RankGame key={key} {...props} game={game} puzzle={puzzle[game]} />
    )
  }

  return (
    <>
      <header className="site-header">
        <span className="site-name">MTG Daily</span>
        <nav>
          {GAMES.map((g) => (
            <a key={g.id} href={`#${g.id}`} aria-current={g.id === game ? 'page' : undefined}>
              {g.label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {today !== date && !random && (
          <p className="new-day">
            A new puzzle is out.{' '}
            <button type="button" onClick={() => setDate(today)}>
              Play today's
            </button>
          </p>
        )}
        {renderGame()}
      </main>
      <footer>
        <p>
          MTG Daily is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards.
          Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
        </p>
        <p>
          Card data from <a href="https://mtgjson.com">MTGJSON</a>, including EDHREC popularity and salt. Not affiliated
          with MTGJSON, EDHREC or Scryfall.
        </p>
      </footer>
    </>
  )
}
