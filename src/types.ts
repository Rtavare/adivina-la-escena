/**
 * Tipos centrales del juego.
 *
 * Tener los tipos en un solo lugar hace que los datos (scenes.ts), los
 * composables (usePuzzle, useTimer) y los componentes hablen el mismo idioma:
 * si cambias una forma aquí, TypeScript marca todo lo que hay que actualizar.
 */

export type DifficultyId = 'facil' | 'normal' | 'dificil'

export interface Difficulty {
  id: DifficultyId
  label: string
  cols: number
  rows: number
}

export const DIFFICULTIES: Difficulty[] = [
  { id: 'facil', label: 'Fácil · 3×3', cols: 3, rows: 3 },
  { id: 'normal', label: 'Normal · 4×3', cols: 4, rows: 3 },
  { id: 'dificil', label: 'Difícil · 4×4', cols: 4, rows: 4 },
]

/** Una escena bíblica completa: imagen, respuesta y pistas. */
export interface Scene {
  id: string
  /** Título de la respuesta. No se muestra hasta que el líder revela. */
  title: string
  reference: string
  characters: string
  message: string
  /** Pistas de texto, en orden. Ninguna dice el nombre de la escena. */
  clues: string[]
  /** URL de la ilustración (importada en data/scenes.ts). */
  image: string
}

export type TeamId = 'azul' | 'dorado'

export interface Team {
  id: TeamId
  name: string
  score: number
}

/** Categorías de puntos que el líder asigna por ronda. */
export type ScoreCategory = 'escena' | 'personajes' | 'mensaje'

export const SCORE_POINTS: Record<ScoreCategory, number> = {
  escena: 100,
  personajes: 50,
  mensaje: 50,
}

export const SCORE_LABELS: Record<ScoreCategory, string> = {
  escena: 'Escena',
  personajes: 'Personajes',
  mensaje: 'Mensaje',
}

/** Puntos ya asignados en la ronda actual (para poder quitarlos con un toque). */
export type RoundAwards = Record<TeamId, Record<ScoreCategory, boolean>>

export function emptyAwards(): RoundAwards {
  return {
    azul: { escena: false, personajes: false, mensaje: false },
    dorado: { escena: false, personajes: false, mensaje: false },
  }
}

/** Fases del juego. App.vue es la máquina de estados que las orquesta. */
export type GameMode = 'group' | 'duel'

export type GamePhase = 'start' | 'playing' | 'completed' | 'revealed' | 'final'

/**
 * Un jugador individual (modo estilo Kahoot): cada teléfono es un jugador
 * con su propio rompecabezas, su contador ✓ y sus puntos acumulados.
 */
export interface PlayerState {
  id: string
  name: string
  /** Su tablero: pieces[pos] = pieza que está en esa posición. */
  pieces: number[]
  /** Piezas correctas en esta ronda: el contador ✓ que sigue subiendo. */
  correctCount: number
  /** Puntos acumulados en todo el juego. */
  score: number
  /** Puntos ganados en la ronda actual. */
  roundScore: number
  /** Piezas correctas acumuladas en todas las rondas. */
  totalCorrect: number
  /** Ya completó su rompecabezas en esta ronda. */
  finished: boolean
  /** Orden en que terminó (1 = primero); null si aún no termina. */
  finishOrder: number | null
}
