import type { ControllerRole } from './protocol'

/**
 * Relay en vivo propio (Cloudflare Worker + Durable Object, ver relay/).
 * Cada código de sala es una sala WebSocket: la pantalla y los teléfonos
 * se conectan aquí; el relay registra qué dispositivos están conectados
 * y reenvía los mensajes. Sin cuentas y sin guardar datos.
 */
export const RELAY_URL =
  'wss://adivina-la-escena-relay.cheyjtavarez-com.workers.dev'

export function roomSocket(roomCode: string, role: ControllerRole | 'host'): WebSocket {
  return new WebSocket(`${RELAY_URL}/room/${roomCode.toUpperCase()}?role=${role}`)
}
