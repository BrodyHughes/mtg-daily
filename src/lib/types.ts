export type Card = {
  name: string
  scryfallId: string
  artist: string
  manaValue: number
  year: number
  colors: string[]
  types: string[]
  subtypes: string[]
  rarity: string
  power: string | null
  toughness: string | null
  /** Rules text with the card's own name hidden. */
  text: string
  rank: number
  salt: number | null
}

export type RankedCard = { name: string; value: number }

export type Puzzle = {
  mystery: { name: string; text: string }
  salt: RankedCard[]
  popularity: RankedCard[]
}

export type Puzzles = Record<string, Puzzle>
