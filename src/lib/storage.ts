import { addDays } from './date.ts'

export type GameId = 'mystery' | 'salt' | 'popularity'
export type Play<G> = { guesses: G[]; outcome?: 'won' | 'lost'; hints?: number }
type History<G> = Record<string, Play<G>>

const storageKey = (game: GameId) => `mtg-daily:${game}`

export function loadHistory<G>(game: GameId): History<G> {
  try {
    return JSON.parse(localStorage.getItem(storageKey(game)) ?? '{}')
  } catch {
    return {}
  }
}

export function savePlay<G>(game: GameId, date: string, play: Play<G>) {
  try {
    localStorage.setItem(storageKey(game), JSON.stringify({ ...loadHistory<G>(game), [date]: play }))
  } catch {
    // Storage can be blocked or full; the game still works without saving.
  }
}

export function streak(history: History<unknown>, today: string): number {
  let day = history[today]?.outcome ? today : addDays(today, -1)
  let count = 0
  while (history[day]?.outcome === 'won') {
    count++
    day = addDays(day, -1)
  }
  return count
}
