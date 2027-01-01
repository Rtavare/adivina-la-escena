import type { GamePhase, RoundAwards, ScoreCategory, Team, TeamId } from '../types'

/**
 * Protocolo entre la pantalla principal (host) y los dos teléfonos.
 *
 * Cada teléfono representa un equipo. El QR de cada equipo lleva a esta misma
 * página con `?control=CODIGO&team=azul|dorado`; al abrirla, la app entra en
 * modo control y se conecta directo a la pantalla por un canal Realtime.
 * No hay servidor propio ni cuentas: el código de sala es la llave.
 *
 * Modo carrera: UN solo rompecabezas grande en la pantalla principal.
 * Cada teléfono muestra la cuadrícula de números; los dos equipos tocan
 * números a la vez dentro de los 3 minutos, las piezas correctas quedan
 * marcadas ✓ en el teléfono y en la pantalla con el color del equipo que
 * las colocó, y gana quien más piezas correctas coloque. Sin turnos.
 */

export type ControllerRole = TeamId | 'admin'

export interface ControllerParams {
  roomCode: string
  team: ControllerRole
}

/** Estado que la pantalla envía a los teléfonos en cada cambio. */
export interface RemoteState {
  phase: GamePhase
  round: number
  totalRounds: number
  cols: number
  rows: number
  total: number
  /** El único tablero grande: posiciones correctas y quién las colocó. */
  board: {
    locked: boolean[]
    lockedBy: (TeamId | 'screen' | null)[]
    correctCount: number
    correctCounts: Record<TeamId, number>
  }
  /** Equipo que ganó la carrera de esta ronda (null si sigue o hubo empate). */
  winner: TeamId | null
  teams: Team[]
  /** Último movimiento, para mostrarlo en el teléfono: "Azul movió 4 ↔ 9". */
  lastMove: string
  timerDisplay: string
  timerRunning: boolean
  cluesShown: number
  totalClues: number
  awards: RoundAwards
  /** Solo para el facilitador: la respuesta de la escena actual. */
  sceneInfo: { title: string; reference: string; characters: string; message: string }
}

/** Mensajes del teléfono a la pantalla. */
export type AdminAction =
  | 'start-game'
  | 'timer-toggle'
  | 'timer-reset'
  | 'hint'
  | 'shuffle'
  | 'complete'
  | 'reveal'
  | 'next'
  | 'restart'

export type ControllerMessage =
  | { type: 'hello'; team: ControllerRole }
  | { type: 'swap'; team: TeamId; a: number; b: number }
  | { type: 'admin'; action: AdminAction }
  | { type: 'award'; team: TeamId; category: ScoreCategory }

/** Mensajes de la pantalla al teléfono. */
export type HostMessage =
  | { type: 'state'; state: RemoteState }
  | { type: 'rejected'; reason: string }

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

/** ID del peer de la pantalla en la red de PeerJS. */
export function hostPeerId(roomCode: string): string {
  return `adivina-la-escena-${roomCode.toLowerCase()}-host`
}

export function controllerUrl(origin: string, pathname: string, roomCode: string, team: ControllerRole): string {
  return `${origin}${pathname}?control=${roomCode}&team=${team}`
}

/** Lee `?control=CODIGO&team=azul|dorado`; null si es la pantalla normal. */
export function parseControllerParams(search: string): ControllerParams | null {
  const params = new URLSearchParams(search)
  const roomCode = params.get('control')?.trim().toUpperCase()
  const team = params.get('team')
  if (!roomCode || (team !== 'azul' && team !== 'dorado' && team !== 'admin')) return null
  return { roomCode, team }
}

export function otherTeam(team: TeamId): TeamId {
  return team === 'azul' ? 'dorado' : 'azul'
}
