import { describe, expect, it } from 'vitest'
import { usePuzzle } from '../src/composables/usePuzzle'

describe('usePuzzle', () => {
  it('baraja sin entregar el rompecabezas armado', () => {
    const puzzle = usePuzzle(4, 3)
    expect(puzzle.total.value).toBe(12)
    expect(puzzle.isComplete.value).toBe(false)
    // Como máximo una pieza nace en su lugar.
    expect(puzzle.correctCount.value).toBeLessThanOrEqual(1)
    // Todas las piezas existen exactamente una vez.
    expect([...puzzle.pieces.value].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 12 }, (_, i) => i),
    )
  })

  it('intercambia dos piezas y bloquea las correctas', () => {
    const puzzle = usePuzzle(3, 3)
    puzzle.solve()
    expect(puzzle.isComplete.value).toBe(true)
    // Con todo correcto, nada se puede mover.
    expect(puzzle.swap(0, 1)).toBe(false)

    puzzle.shuffle()
    // Busca dos posiciones movibles y verifica el intercambio.
    const movable = puzzle.pieces.value
      .map((piece, pos) => ({ piece, pos }))
      .filter(({ piece, pos }) => piece !== pos)
      .map(({ pos }) => pos)
    const [a, b] = [movable[0]!, movable[1]!]
    const pieceA = puzzle.pieces.value[a]
    const pieceB = puzzle.pieces.value[b]
    expect(puzzle.swap(a, b)).toBe(true)
    expect(puzzle.pieces.value[a]).toBe(pieceB)
    expect(puzzle.pieces.value[b]).toBe(pieceA)
  })

  it('tap selecciona y el segundo tap intercambia', () => {
    const puzzle = usePuzzle(3, 3)
    puzzle.shuffle()
    const movable = puzzle.pieces.value
      .map((piece, pos) => ({ piece, pos }))
      .filter(({ piece, pos }) => piece !== pos)
      .map(({ pos }) => pos)
    const [a, b] = [movable[0]!, movable[1]!]
    puzzle.tap(a)
    expect(puzzle.selected.value).toBe(a)
    puzzle.tap(a) // tocar la misma deselecciona
    expect(puzzle.selected.value).toBeNull()
    puzzle.tap(a)
    puzzle.tap(b)
    expect(puzzle.selected.value).toBeNull()
  })

  it('solve completa y setSize cambia la dificultad', () => {
    const puzzle = usePuzzle(4, 3)
    puzzle.solve()
    expect(puzzle.correctCount.value).toBe(12)
    puzzle.setSize(4, 4)
    expect(puzzle.total.value).toBe(16)
    expect(puzzle.isComplete.value).toBe(false)
  })
})
