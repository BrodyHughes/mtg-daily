import { describe, expect, it } from 'vitest'
import { checkOrder, compareCards, solveOrder } from './compare.ts'
import { addDays } from './date.ts'
import { redactName } from './redact.ts'
import { searchCards } from './search.ts'
import { streak } from './storage.ts'
import type { Card } from './types.ts'

const base: Card = {
  name: 'Bear', scryfallId: 'ab', artist: 'A', manaValue: 2, year: 2000, colors: ['G'], types: ['Creature'],
  subtypes: ['Bear'], rarity: 'common', power: '2', toughness: '2', text: '', rank: 1, salt: null,
}
const compare = (guess: Partial<Card>, answer: Partial<Card>) =>
  compareCards({ ...base, ...guess }, { ...base, ...answer })

describe('compareCards', () => {
  it('matches a card with itself on everything', () => {
    expect(Object.values(compare({}, {})).every((c) => c.result === 'hit')).toBe(true)
  })
  it('points numbers toward the answer', () => {
    expect(compare({ manaValue: 1 }, { manaValue: 4 }).manaValue).toEqual({ result: 'miss', arrow: 'up' })
    expect(compare({ year: 2020 }, { year: 1993 }).year).toEqual({ result: 'miss', arrow: 'down' })
  })
  it('handles multicolor and colorless', () => {
    expect(compare({ colors: ['U', 'W'] }, { colors: ['W', 'U'] }).colors.result).toBe('hit')
    expect(compare({ colors: ['W'] }, { colors: ['W', 'U'] }).colors.result).toBe('partial')
    expect(compare({ colors: ['W', 'U'] }, { colors: ['W'] }).colors.result).toBe('partial')
    expect(compare({ colors: [] }, { colors: [] }).colors.result).toBe('hit')
    expect(compare({ colors: [] }, { colors: ['W'] }).colors.result).toBe('miss')
  })
  it('handles missing and variable power', () => {
    expect(compare({ power: null }, { power: null }).power.result).toBe('hit')
    expect(compare({ power: null }, { power: '0' }).power).toEqual({ result: 'miss' })
    expect(compare({ power: '*' }, { power: '*' }).power.result).toBe('hit')
    expect(compare({ power: '*' }, { power: '3' }).power).toEqual({ result: 'miss' })
  })
})

describe('ranking', () => {
  const cards = [{ name: 'a', value: 2 }, { name: 'b', value: 3 }, { name: 'c', value: 1 }]
  it('orders salt high to low and rank low to high', () => {
    expect(solveOrder(cards, true)).toEqual(['b', 'a', 'c'])
    expect(solveOrder(cards, false)).toEqual(['c', 'a', 'b'])
  })
  it('marks correct spots', () => {
    expect(checkOrder(['b', 'c', 'a'], ['b', 'a', 'c'])).toEqual([true, false, false])
  })
})

describe('redactName', () => {
  it('hides full and short legendary names only as whole words', () => {
    expect(redactName('When Neheb attacks, Nehebs.', 'Neheb, the Eternal', true)).toBe('When █████ attacks, Nehebs.')
    expect(redactName('Norin leaves.', 'Norin the Wary', true)).toBe('█████ leaves.')
    expect(redactName('Dusk. Dawn.', 'Dusk // Dawn', false)).toBe('█████. █████.')
  })
})

describe('searchCards', () => {
  it('ignores accents and punctuation, and puts prefixes first', () => {
    expect(searchCards(["Urza's Saga", 'Lórien Revealed'], 'urzas')).toEqual(["Urza's Saga"])
    expect(searchCards(['Lórien Revealed'], 'lorien')).toEqual(['Lórien Revealed'])
    for (const q of ['niv mizzet', 'niv-mizzet', 'nivmizzet']) expect(searchCards(['Niv-Mizzet, Parun'], q)).toHaveLength(1)
    expect(searchCards(['Wear // Tear'], 'wear tear')).toHaveLength(1)
    expect(searchCards(['The Sol', 'Sol Ring'], 'sol')).toEqual(['Sol Ring', 'The Sol'])
  })
})

describe('streak', () => {
  const won = { guesses: [], outcome: 'won' as const }
  it('survives until today is played, then follows the result', () => {
    const history = { '2026-12-31': won, '2027-01-01': won }
    expect(streak(history, '2027-01-02')).toBe(2)
    expect(streak({ ...history, '2027-01-02': won }, '2027-01-02')).toBe(3)
    expect(streak({ ...history, '2027-01-02': { guesses: [], outcome: 'lost' } }, '2027-01-02')).toBe(0)
    expect(streak(history, '2027-01-03')).toBe(0)
  })
  it('steps over daylight saving and year ends', () => {
    expect(addDays('2027-03-14', 1)).toBe('2027-03-15')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})
