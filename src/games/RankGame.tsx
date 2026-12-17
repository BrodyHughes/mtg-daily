import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type ReactNode } from 'react'
import { checkOrder, solveOrder } from '../lib/compare.ts'
import { cardImage } from '../lib/images.ts'
import type { Card, RankedCard } from '../lib/types.ts'
import { Result } from './Result.tsx'
import { usePlay } from './usePlay.ts'

const MAX_GUESSES = 4

const MODES = {
  salt: {
    title: 'Salt',
    intro: 'Drag the cards from saltiest to least salty.',
    first: 'Saltiest',
    last: 'Least salty',
    descending: true,
    format: (v: number) => `${v.toFixed(2)} salt`,
  },
  popularity: {
    title: 'Popularity',
    intro: 'Drag the cards from most to least played in Commander.',
    first: 'Most played',
    last: 'Least played',
    descending: false,
    format: (v: number) => `#${v.toLocaleString()}`,
  },
}

type SlotProps = { card: Card; label: string; locked: boolean; value?: string }

function Slot({ card, label, locked, value }: SlotProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.name,
    disabled: locked,
  })
  return (
    <li>
      <span className="slot-label">{label}</span>
      <div
        ref={setNodeRef}
        className={`rank-card${locked ? ' locked-card' : ''}${isDragging ? ' dragging' : ''}`}
        style={{ transform: CSS.Transform.toString(transform), transition }}
        {...(locked ? {} : { ...attributes, ...listeners })}
        aria-label={card.name}
      >
        <img src={cardImage(card.scryfallId, 'normal')} alt={card.name} width={488} height={680} draggable={false} />
      </div>
      <span className="card-name">{card.name}</span>
      {value && <span className="card-value">{value}</span>}
    </li>
  )
}

type Props = {
  game: 'salt' | 'popularity'
  /** Missing for random rounds. */
  daily?: { date: string; number: number }
  cards: Map<string, Card>
  puzzle: RankedCard[]
  actions: ReactNode
}

export function RankGame({ game, daily, cards, puzzle, actions }: Props) {
  const mode = MODES[game]
  const { guesses, outcome, addGuess, streak } = usePlay<string[]>(game, daily?.date)
  const [order, setOrder] = useState(() => guesses.at(-1) ?? puzzle.map((c) => c.name))
  const solution = solveOrder(puzzle, mode.descending)
  const lastGuess = guesses.at(-1)
  const locked = lastGuess ? checkOrder(lastGuess, solution) : order.map(() => false)
  const values = new Map(puzzle.map((c) => [c.name, mode.format(c.value)]))
  const shown = outcome ? solution : order
  const movable = order.filter((_, i) => !locked[i])
  const left = MAX_GUESSES - guesses.length

  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const moved = arrayMove(movable, movable.indexOf(String(active.id)), movable.indexOf(String(over.id)))
    setOrder(order.map((name, i) => (locked[i] ? name : moved.shift()!)))
  }

  const shareText = [
    `MTG Daily: ${mode.title} #${daily?.number} ${outcome === 'won' ? guesses.length : 'X'}/${MAX_GUESSES}`,
    ...guesses.map((g) =>
      checkOrder(g, solution)
        .map((ok) => (ok ? '🟩' : '🟥'))
        .join(''),
    ),
  ].join('\n')

  return (
    <div className="rank">
      <h1>{daily ? `${mode.title} #${daily.number}` : `Random ${mode.title}`}</h1>
      {!outcome && (
        <p>
          {mode.intro} Correct spots lock in. {left} {left === 1 ? 'guess' : 'guesses'} left.
        </p>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={movable} strategy={rectSortingStrategy} disabled={Boolean(outcome)}>
          <ol className="rank-row">
            {shown.map((name, i) => (
              <Slot
                key={name}
                card={cards.get(name)!}
                label={i === 0 ? `1. ${mode.first}` : i === 5 ? `6. ${mode.last}` : `${i + 1}.`}
                locked={Boolean(outcome) || locked[i]}
                value={outcome || locked[i] ? values.get(name) : undefined}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      {outcome ? (
        <Result streak={streak} shareText={daily && shareText}>
          {outcome === 'won' ? `Solved in ${guesses.length}.` : "Out of guesses. That's the right order."}
        </Result>
      ) : (
        <button
          type="button"
          disabled={lastGuess?.every((name, i) => name === order[i])}
          onClick={() => addGuess(order, checkOrder(order, solution).every(Boolean), MAX_GUESSES)}
        >
          Check order
        </button>
      )}

      <div className="actions">{actions}</div>

      {guesses.length > 0 && (
        <ol className="marks" aria-label="Previous guesses">
          {guesses.map((g, i) => {
            const marks = checkOrder(g, solution)
            return (
              <li key={i} aria-label={`Guess ${i + 1}: ${marks.filter(Boolean).length} of 6 correct`}>
                {marks.map((ok, j) => (
                  <span key={j} className={ok ? 'hit' : 'miss'} />
                ))}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
