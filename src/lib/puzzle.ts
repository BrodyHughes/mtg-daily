import { solveOrder } from './compare.ts'
import type { Card, Puzzle, RankedCard } from './types.ts'

export const GUESS_MAX_RANK = 3000
export const SALTY = 1.5
const ANSWER_MAX_RANK = 2000
const LAND_CHANCE = 0.1
const SALT_GAP = 0.15
const RANK_RATIO = 1.5

const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)]

function shuffle<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Picks six cards whose values are all far enough apart, in a scrambled order. */
function pickRanking(
  pool: RankedCard[],
  first: RankedCard[],
  recent: Set<string>,
  farApart: (low: number, high: number) => boolean,
  descending: boolean,
): RankedCard[] {
  const fresh = (cards: RankedCard[]) => cards.filter((c) => !recent.has(c.name))
  const [freshPool, freshFirst] = [fresh(pool), fresh(first)]
  for (let attempt = 0; attempt < 1000; attempt++) {
    const chosen = [pick(freshFirst)]
    for (let i = 0; i < 500 && chosen.length < 6; i++) {
      const card = pick(freshPool)
      if (chosen.every((c) => farApart(Math.min(c.value, card.value), Math.max(c.value, card.value)))) chosen.push(card)
    }
    if (chosen.length < 6) continue
    const solution = solveOrder(chosen, descending)
    let order = shuffle(chosen)
    while (order.every((c, i) => c.name === solution[i])) order = shuffle(chosen)
    return order
  }
  throw new Error('Could not find six cards far enough apart')
}

/** Builds a puzzle for each game, leaving out the given card names. */
export function makePuzzle(cards: Card[], avoid: Record<keyof Puzzle, Set<string>>): Puzzle {
  const wantLand = Math.random() < LAND_CHANCE
  const answer = pick(
    cards.filter(
      (c) => c.rank <= ANSWER_MAX_RANK && c.types.includes('Land') === wantLand && !avoid.mystery.has(c.name),
    ),
  )
  const saltPool = cards.flatMap(({ name, salt }) => (salt === null ? [] : [{ name, value: salt }]))
  const saltyPool = saltPool.filter((c) => c.value >= SALTY)
  const popularityPool = cards.filter((c) => c.rank <= GUESS_MAX_RANK).map(({ name, rank }) => ({ name, value: rank }))
  return {
    mystery: { name: answer.name, text: answer.text },
    salt: pickRanking(saltPool, saltyPool, avoid.salt, (low, high) => high - low >= SALT_GAP, true),
    popularity: pickRanking(
      popularityPool, popularityPool, avoid.popularity, (low, high) => high / low >= RANK_RATIO, false,
    ),
  }
}
