import { describe, expect, it } from 'vitest'

import {
  correctCountOf,
  finishBonus,
  rankFinal,
  rankOf,
  rankRound,
  shuffledPieces,
} from '../src/game/players'
import type { PlayerState } from '../src/types'

function player(partial: Partial<PlayerState>): PlayerState {
  return {
    id: 'p',
    name: 'Jugador',
    pieces: [],
    correctCount: 0,
    score: 0,
    roundScore: 0,
    totalCorrect: 0,
    finished: false,
    finishOrder: null,
    ...partial,
  }
}

describe('modo individual: barajar y contar', () => {
  it('ninguna pieza nace en su lugar (contador desde 0)', () => {
    for (const total of [9, 12, 16]) {
      for (let i = 0; i < 30; i++) {
        const pieces = shuffledPieces(total)
        expect(correctCountOf(pieces)).toBe(0)
        expect([...pieces].sort((a, b) => a - b)).toEqual(
          Array.from({ length: total }, (_, n) => n),
        )
      }
    }
  })

  it('cuenta las piezas correctas', () => {
    expect(correctCountOf([0, 2, 1, 3])).toBe(2)
    expect(correctCountOf([1, 0, 3, 2])).toBe(0)
  })

  it('bono por completar: base + tiempo restante con tope', () => {
    expect(finishBonus(0)).toBe(50)
    expect(finishBonus(45)).toBe(95)
    expect(finishBonus(180)).toBe(140) // tope de 90
    expect(finishBonus(-5)).toBe(50)
  })
})

describe('modo individual: tabla de posiciones', () => {
  const ana = player({ id: 'ana', name: 'Ana', correctCount: 8, score: 120 })
  const beto = player({ id: 'beto', name: 'Beto', correctCount: 10, score: 100 })
  const carla = player({
    id: 'carla',
    name: 'Carla',
    correctCount: 10,
    score: 100,
    finished: true,
    finishOrder: 1,
  })

  it('la ronda ordena por correctas, luego puntos, luego quién terminó antes', () => {
    const ranked = rankRound([ana, beto, carla])
    expect(ranked.map((p) => p.id)).toEqual(['carla', 'beto', 'ana'])
    expect(rankOf(ranked, 'beto')).toBe(2)
    expect(rankOf(ranked, 'nadie')).toBeNull()
  })

  it('el final ordena por puntos acumulados', () => {
    const ranked = rankFinal([
      player({ id: 'a', name: 'A', score: 200, totalCorrect: 20 }),
      player({ id: 'b', name: 'B', score: 260, totalCorrect: 18 }),
      player({ id: 'c', name: 'C', score: 200, totalCorrect: 25 }),
    ])
    expect(ranked.map((p) => p.id)).toEqual(['b', 'c', 'a'])
  })
})
