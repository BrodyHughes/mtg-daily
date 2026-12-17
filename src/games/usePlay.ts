import { useState } from 'react'
import { loadHistory, savePlay, streak, type GameId, type Play } from '../lib/storage.ts'

/** Plays without a date are random rounds, which are never saved. */
export function usePlay<G>(game: GameId, date?: string) {
  const [play, setPlay] = useState<Play<G>>(() => (date && loadHistory<G>(game)[date]) || { guesses: [] })

  function update(next: Play<G>) {
    if (date) savePlay(game, date, next)
    setPlay(next)
  }

  function addGuess(guess: G, won: boolean, maxGuesses: number) {
    const guesses = [...play.guesses, guess]
    const outcome = won ? 'won' : guesses.length >= maxGuesses ? 'lost' : undefined
    update({ ...play, guesses, outcome })
  }

  const hints = play.hints ?? 0
  const addHint = () => update({ ...play, hints: hints + 1 })

  return { ...play, hints, addGuess, addHint, streak: date ? streak({ ...loadHistory<G>(game), [date]: play }, date) : 0 }
}
