import { expect, it } from 'vitest'
import cardList from '../public/data/cards.json'
import puzzleData from '../public/data/puzzles.json'
import { solveOrder } from './lib/compare.ts'
import { addDays } from './lib/date.ts'
import { makePuzzle } from './lib/puzzle.ts'
import type { Card, Puzzles, RankedCard } from './lib/types.ts'

const cards = new Map((cardList as Card[]).map((c) => [c.name, c]))
const puzzles = puzzleData as Puzzles
const days = Object.entries(puzzles)

it('has unique, complete cards', () => {
  expect(cards.size).toBe(cardList.length)
  for (const c of cards.values()) {
    expect(c.scryfallId, c.name).toMatch(/^[0-9a-f-]{36}$/)
    expect(c.year, c.name).toBeGreaterThanOrEqual(1993)
    expect(new Set(c.name.split(' // ')).size, c.name).toBe(c.name.split(' // ').length)
  }
})

it('dates cards by their first printing, not reprint collections', () => {
  expect(cards.get('Command Tower')!.year).toBe(2011)
  expect(cards.get('Path to Exile')!.year).toBe(2009)
  expect(cards.get('Sol Ring')!.year).toBe(1993)
})

it('counts both halves of split cards, but only the front of other cards', () => {
  expect(cards.get('Wear // Tear')).toMatchObject({ manaValue: 3, colors: ['R', 'W'] })
  expect(cards.get('Dusk // Dawn')!.manaValue).toBe(9)
  expect(cards.get('Monster Manual // Zoological Study')).toMatchObject({ manaValue: 4, types: ['Artifact'] })
})

it('covers consecutive days without repeating a mystery card', () => {
  const dates = days.map(([d]) => d).sort()
  dates.slice(1).forEach((d, i) => expect(d).toBe(addDays(dates[i], 1)))
  expect(new Set(days.map(([, p]) => p.mystery.name)).size).toBe(days.length)
})

it('has fair, unsolved rankings', () => {
  const check = (list: RankedCard[], descending: boolean, farApart: (low: number, high: number) => boolean) => {
    const solution = solveOrder(list, descending)
    expect(new Set(solution).size).toBe(6)
    expect(list.map((c) => c.name)).not.toEqual(solution)
    const values = list.map((c) => c.value).sort((a, b) => a - b)
    values.slice(1).forEach((v, i) => expect(farApart(values[i], v)).toBe(true))
  }
  const avoid = { mystery: new Set(days.map(([, p]) => p.mystery.name)), salt: new Set<string>(), popularity: new Set<string>() }
  const random = Array.from({ length: 200 }, () => makePuzzle([...cards.values()], avoid))
  for (const p of random) expect(avoid.mystery.has(p.mystery.name)).toBe(false)
  for (const p of [...days.map(([, p]) => p), ...random]) {
    check(p.salt, true, (low, high) => high - low >= 0.15)
    check(p.popularity, false, (low, high) => high / low >= 1.5)
    for (const c of [p.mystery, ...p.salt, ...p.popularity]) expect(cards.has(c.name), c.name).toBe(true)
  }
})
