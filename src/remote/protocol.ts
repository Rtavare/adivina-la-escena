import type { GameMode, GamePhase, PlayerState } from '../types'

/**
 * Protocolo entre la pantalla principal (host) y los teléfonos.
 *
 * Modo individual estilo Kahoot: la pantalla muestra UN solo QR de entrada
 * (`?join=CODIGO`). Cada joven escanea, escribe su nombre y entra como
 * jugador con su propio rompecabezas en su teléfono. La pantalla grande
 * muestra la tabla de posiciones en vivo. No hay cuentas: el código de
 * sala aleatorio de 8 caracteres es la llave, y cada teléfono guarda su
 * nombre e ID en localStorage para volver como el mismo jugador si se
 * desconecta.
 *
 * Junto al QR de jugadores va el QR del facilitador
 * (`?control=CODIGO&team=admin`, solo para el líder): su teléfono corre
 * el juego y ve la respuesta. El relay entrega el estado con respuesta
 * (`admin-state`) solo a ese teléfono.
 */

export type ControllerRole = 'player' | 'admin'

export interface ControllerParams {
  roomCode: string
  role: ControllerRole
}

/** Estado que la pantalla envía a los teléfonos en cada cambio. */
export interface RemoteState {
  /** group = con facilitador; duel = 1 contra 1 sin facilitador. */
  mode: GameMode
  phase: GamePhase
  round: number
  totalRounds: number
  cols: number
  rows: number
  total: number
  /** Índice de la escena, para que cada teléfono dibuje su rompecabezas. */
  sceneIndex: number
  /** Todos los jugadores con su tablero, contador ✓ y puntos. */
  players: PlayerState[]
  /** Jugador que ganó la ronda (null si sigue o no hay jugadores). */
  winnerId: string | null
  /** Último logro, para mostrarlo en la pantalla: "María ✓ 7/12". */
  lastMove: string
  timerDisplay: string
  timerRunning: boolean
  cluesShown: number
  totalClues: number
  /** Pistas ya mostradas (las mismas que ve la pantalla grande). */
  clues: string[]
  /**
   * Respuesta de la escena. Para los jugadores solo viaja cuando el
   * líder ya reveló (revealed/final); el facilitador la recibe siempre
   * en su mensaje `admin-state` separado.
   */
  sceneInfo: {
    title: string
    reference: string
    characters: string
    message: string
  } | null
}

/** Acciones que el facilitador puede correr desde su teléfono. */
export type AdminAction =
  | 'start-game'
  | 'timer-toggle'
  | 'timer-reset'
  | 'hint'
  | 'end-round'
  | 'end-game'
  | 'reveal'
  | 'next'
  | 'restart'

/** Acciones que un duelista puede correr desde su teléfono (modo 1 contra 1). */
export type PlayerAction = 'start-game' | 'hint' | 'reveal' | 'next' | 'end-game'

/** Mensajes del teléfono a la pantalla. */
export type ControllerMessage =
  | { type: 'join'; playerId: string; name: string }
  | { type: 'swap'; playerId: string; a: number; b: number }
  | { type: 'hello'; team?: string }
  | { type: 'admin'; action: AdminAction }
  | { type: 'player-action'; playerId: string; action: PlayerAction }
  // Enlace viejo de puntos por equipo: la pantalla lo ignora.
  | { type: 'award'; team: string; category: string }

/** Mensajes de la pantalla a los teléfonos. */
export type HostMessage =
  | { type: 'state'; state: RemoteState }
  /** Igual que state pero con la respuesta: solo para el facilitador. */
  | { type: 'admin-state'; state: RemoteState }
  | { type: 'rejected'; playerId: string; reason: string }

const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // sin 0/O ni 1/I/L

/**
 * Código de sala aleatorio (8 caracteres, ~850 mil millones de combinaciones):
 * si varias iglesias juegan a la vez, cada pantalla tiene su propia sala.
 */
export function makeRoomCode(length = 8): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join('')
}

/** URL que lleva el único QR de entrada para los jugadores. */
export function joinUrl(origin: string, pathname: string, roomCode: string): string {
  return `${origin}${pathname}?join=${roomCode}`
}

/** URL que lleva el QR del facilitador (solo para el líder). */
export function adminUrl(origin: string, pathname: string, roomCode: string): string {
  return `${origin}${pathname}?control=${roomCode}&team=admin`
}

/**
 * Lee los parámetros del teléfono:
 * - `?join=CODIGO` → jugador (el QR actual).
 * - `?control=CODIGO&team=admin` → facilitador (solo el líder).
 * - `?control=CODIGO&team=azul|dorado` → enlace viejo de equipo; entra como jugador.
 * Devuelve null si es la pantalla normal.
 */
export function parseControllerParams(search: string): ControllerParams | null {
  const params = new URLSearchParams(search)
  const join = params.get('join')?.trim().toUpperCase()
  if (join) return { roomCode: join, role: 'player' }
  const control = params.get('control')?.trim().toUpperCase()
  const team = params.get('team')
  if (!control) return null
  if (team === 'admin') return { roomCode: control, role: 'admin' }
  if (team === 'azul' || team === 'dorado') return { roomCode: control, role: 'player' }
  return null
}
