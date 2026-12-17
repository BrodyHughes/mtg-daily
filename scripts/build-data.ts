import { execFileSync } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { addDays, dateKey } from '../src/lib/date.ts'
import { GUESS_MAX_RANK, makePuzzle, SALTY } from '../src/lib/puzzle.ts'
import { redactName } from '../src/lib/redact.ts'
import type { Card, Puzzles } from '../src/lib/types.ts'

const RANK_REUSE_DAYS = 30
const DAYS_AHEAD = 365

const CACHE = '.cache'
const CARDS_FILE = 'public/data/cards.json'
const PUZZLES_FILE = 'public/data/puzzles.json'

type Printing = {
  name: string
  number: string
  flavorName?: string
  side?: string
  layout: string
  language: string
  artist?: string
  availability: string[]
  borderColor: string
  finishes: string[]
  frameEffects?: string[]
  isFullArt?: boolean
  isReprint?: boolean
  originalReleaseDate?: string
  promoTypes?: string[]
  identifiers: { scryfallId: string }
  legalities: { commander?: string }
  manaValue: number
  faceManaValue?: number
  colors: string[]
  supertypes: string[]
  types: string[]
  subtypes: string[]
  rarity: string
  power?: string
  toughness?: string
  text?: string
  edhrecRank?: number
  edhrecSaltiness?: number
}
type SetFile = { data: { type: string; releaseDate: string; cards: Printing[] } }
type Entry = { printing: Printing; score: number; date: string; year: number }

async function download() {
  const incoming = `${CACHE}/incoming`
  rmSync(incoming, { recursive: true, force: true })
  mkdirSync(incoming, { recursive: true })
  const archive = `${CACHE}/sets.tar.gz`
  const res = await fetch('https://mtgjson.com/api/v5/AllSetFiles.tar.gz')
  if (!res.ok || !res.body) throw new Error(`MTGJSON download failed: ${res.status}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(archive))
  execFileSync('tar', ['-xzf', archive, '-C', incoming])
  rmSync(`${CACHE}/sets`, { recursive: true, force: true })
  renameSync(incoming, `${CACHE}/sets`)
}

const REGULAR_SETS = ['core', 'expansion', 'commander', 'masters', 'draft_innovation']

/** Higher is a more ordinary-looking printing. */
function regularity(p: Printing, setType: string): number {
  return [
    !p.flavorName,
    REGULAR_SETS.includes(setType),
    !p.promoTypes?.length,
    !p.isFullArt,
    !p.frameEffects?.some((e) => ['showcase', 'extendedart', 'inverted', 'etched'].includes(e)),
    p.borderColor !== 'borderless',
    p.finishes.includes('nonfoil'),
  ].filter(Boolean).length
}

/** Both halves of a split card count toward its characteristics, unlike other two-part cards. */
function mergeSplit(front: Printing, cards: Printing[]): Printing {
  const back = cards.find((c) => c.name === front.name && c.number === front.number && c.side === 'b')
  if (!back || !['split', 'aftermath'].includes(front.layout)) return front
  const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]
  return {
    ...front,
    faceManaValue: front.manaValue,
    colors: union(front.colors, back.colors),
    types: union(front.types, back.types),
    subtypes: union(front.subtypes, back.subtypes),
    text: `${front.text ?? ''}\n//\n${back.text ?? ''}`,
  }
}

function readCards(): Map<string, Entry> {
  const today = dateKey()
  const entries = new Map<string, Entry>()
  for (const path of readdirSync(`${CACHE}/sets`, { recursive: true }) as string[]) {
    if (!path.endsWith('.json') || path.split('/').pop()!.startsWith('.')) continue
    const { data: set } = JSON.parse(readFileSync(`${CACHE}/sets/${path}`, 'utf8')) as SetFile
    if (set.releaseDate > today || set.type === 'memorabilia') continue
    for (const p of set.cards) {
      // Reversible reprints are listed as "Name // Name", duplicating the real card.
      if (p.layout === 'reversible_card') continue
      if ((p.side && p.side !== 'a') || p.language !== 'English' || !p.availability.includes('paper')) continue
      if (p.legalities.commander !== 'Legal' || p.supertypes.includes('Basic') || !p.edhrecRank) continue
      // Reprint collections (The List, Secret Lair) carry one early date for every card, so only originals count.
      const year = p.isReprint ? Infinity : Number((p.originalReleaseDate ?? set.releaseDate).slice(0, 4))
      const score = regularity(p, set.type)
      const old = entries.get(p.name)
      const better = !old || score > old.score || (score === old.score && set.releaseDate > old.date)
      entries.set(p.name, {
        ...(better ? { printing: mergeSplit(p, set.cards), score, date: set.releaseDate } : old),
        year: Math.min(year, old?.year ?? year),
      })
    }
  }
  return entries
}

function toCard({ printing: p, year }: Entry): Card {
  return {
    name: p.name,
    scryfallId: p.identifiers.scryfallId,
    artist: p.artist ?? 'Unknown',
    manaValue: p.faceManaValue ?? p.manaValue,
    year,
    colors: p.colors,
    types: [...p.supertypes, ...p.types],
    subtypes: p.subtypes,
    rarity: p.rarity,
    power: p.power ?? null,
    toughness: p.toughness ?? null,
    text: redactName(p.text ?? '', p.name, p.supertypes.includes('Legendary')),
    rank: p.edhrecRank!,
    salt: p.edhrecSaltiness ?? null,
  }
}

if (!process.argv.includes('--cached') || !existsSync(`${CACHE}/sets`)) await download()

const entries = readCards()
if (!entries.size) throw new Error('No cards found. Run `pnpm data` without --cached.')
const all = [...entries.values()]
const popular = all.filter((e) => e.printing.edhrecRank! <= GUESS_MAX_RANK)
const salty = all.filter((e) => (e.printing.edhrecSaltiness ?? 0) >= SALTY)
const pool = [...new Set([...popular, ...salty])].map(toCard)

const puzzles: Puzzles = existsSync(PUZZLES_FILE) ? JSON.parse(readFileSync(PUZZLES_FILE, 'utf8')) : {}
const usedAnswers = new Set(Object.values(puzzles).map((p) => p.mystery.name))

const start = Object.keys(puzzles).sort()[0] ?? dateKey()
const end = addDays(dateKey(), DAYS_AHEAD)
for (let date = start; date < end; date = addDays(date, 1)) {
  if (puzzles[date]) continue

  const recent = { salt: new Set<string>(), popularity: new Set<string>() }
  for (let back = 1; back <= RANK_REUSE_DAYS; back++) {
    const past = puzzles[addDays(date, -back)]
    past?.salt.forEach((c) => recent.salt.add(c.name))
    past?.popularity.forEach((c) => recent.popularity.add(c.name))
  }

  puzzles[date] = makePuzzle(pool, { mystery: usedAnswers, ...recent })
  usedAnswers.add(puzzles[date].mystery.name)
}

// Cards from older puzzles stay in the list even if they fall out of the pool.
const previous: Card[] = existsSync(CARDS_FILE) ? JSON.parse(readFileSync(CARDS_FILE, 'utf8')) : []
const cards = new Map(previous.map((c) => [c.name, c]))
const inPuzzles = Object.values(puzzles).flatMap((p) => [p.mystery, ...p.salt, ...p.popularity].map((c) => c.name))
const keep = new Set([...popular, ...salty].map((e) => e.printing.name).concat(inPuzzles))
const output = [...keep]
  .map((name) => (entries.has(name) ? toCard(entries.get(name)!) : cards.get(name)!))
  .sort((a, b) => a.name.localeCompare(b.name))

mkdirSync('public/data', { recursive: true })
writeFileSync(CARDS_FILE, JSON.stringify(output))
writeFileSync(PUZZLES_FILE, JSON.stringify(puzzles))
console.log(`${output.length} cards (${salty.length} salty), ${Object.keys(puzzles).length} days of puzzles`)
