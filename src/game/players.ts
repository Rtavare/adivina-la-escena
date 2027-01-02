import type { PlayerState } from '../types'

/**
 * Lógica pura del modo individual (estilo Kahoot), separada de la vista
 * para poder probarla con Vitest: barajar sin piezas en su lugar, contar
 * correctas, puntos y orden de la tabla de posiciones.
 *
 * Puntos: +10 por cada pieza que cae en su lugar; al completar, bono de
 * +50 más 1 punto por segundo restante (con tope, para que terminar
 * rápido ayude sin aplastar todo lo demás).
 */

export const POINTS_PER_PIECE = 10
export const FINISH_BONUS = 50
export const TIME_BONUS_CAP = 90

/** Cuántas piezas están en su posición correcta. */
export function correctCountOf(pieces: number[]): number {
  return pieces.filter((piece, pos) => piece === pos).length
}

/**
 * Baraja `total` piezas garantizando que ninguna nazca en su lugar
 * (derangement): el contador ✓ de cada jugador arranca en 0, justo
 * para todos aunque cada quien reciba una mezcla distinta.
 */
export function shuffledPieces(total: number): number[] {
  let next: number[] = []
  do {
    next = Array.from({ length: total }, (_, i) => i)
    // Fisher-Yates
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[next[i], next[j]] = [next[j]!, next[i]!]
    }
  } while (correctCountOf(next) > 0)
  return next
}

/** Bono por completar: base + segundos restantes con tope. */
export function finishBonus(secondsRemaining: number): number {
  return FINISH_BONUS + Math.min(Math.max(secondsRemaining, 0), TIME_BONUS_CAP)
}

/**
 * Orden de la ronda en vivo: más piezas correctas primero; empate se
 * rompe por más puntos y luego por quien terminó antes.
 */
export function rankRound(players: PlayerState[]): PlayerState[] {
  return [...players].sort(
    (a, b) =>
      b.correctCount - a.correctCount ||
      b.score - a.score ||
      (a.finishOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.finishOrder ?? Number.MAX_SAFE_INTEGER) ||
      a.name.localeCompare(b.name),
  )
}

/** Orden final del juego: más puntos acumulados primero. */
export function rankFinal(players: PlayerState[]): PlayerState[] {
  return [...players].sort(
    (a, b) =>
      b.score - a.score ||
      b.totalCorrect - a.totalCorrect ||
      a.name.localeCompare(b.name),
  )
}

/** Posición (1-based) de un jugador en una tabla ya ordenada. */
export function rankOf(ranked: PlayerState[], playerId: string): number | null {
  const index = ranked.findIndex((p) => p.id === playerId)
  return index === -1 ? null : index + 1
}
