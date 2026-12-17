import type { Card, RankedCard } from './types.ts'

export type Result = 'hit' | 'partial' | 'miss'
export type Clue = { result: Result; arrow?: 'up' | 'down' }

export const ATTRIBUTES = [
  'manaValue',
  'colors',
  'types',
  'subtypes',
  'rarity',
  'power',
  'toughness',
  'year',
] as const
export type Attribute = (typeof ATTRIBUTES)[number]

function compareNumber(guess: number, answer: number): Clue {
  if (guess === answer) return { result: 'hit' }
  return { result: 'miss', arrow: answer > guess ? 'up' : 'down' }
}

function compareSet(guess: string[], answer: string[]): Clue {
  const shared = guess.filter((x) => answer.includes(x)).length
  if (shared === guess.length && shared === answer.length) return { result: 'hit' }
  return { result: shared ? 'partial' : 'miss' }
}

function compareStat(guess: string | null, answer: string | null): Clue {
  if (guess === answer) return { result: 'hit' }
  if (guess === null || answer === null) return { result: 'miss' }
  const [g, a] = [Number(guess), Number(answer)]
  return Number.isNaN(g) || Number.isNaN(a) ? { result: 'miss' } : compareNumber(g, a)
}

export function compareCards(guess: Card, answer: Card): Record<Attribute, Clue> {
  return {
    manaValue: compareNumber(guess.manaValue, answer.manaValue),
    colors: compareSet(guess.colors, answer.colors),
    types: compareSet(guess.types, answer.types),
    subtypes: compareSet(guess.subtypes, answer.subtypes),
    rarity: { result: guess.rarity === answer.rarity ? 'hit' : 'miss' },
    power: compareStat(guess.power, answer.power),
    toughness: compareStat(guess.toughness, answer.toughness),
    year: compareNumber(guess.year, answer.year),
  }
}

/** Salt is ordered high to low; popularity rank is ordered low to high. */
export function solveOrder(cards: RankedCard[], descending: boolean): string[] {
  return [...cards]
    .sort((a, b) => (descending ? b.value - a.value : a.value - b.value))
    .map((c) => c.name)
}

export function checkOrder(order: string[], solution: string[]): boolean[] {
  return order.map((name, i) => name === solution[i])
}
