import { ref } from 'vue'

import {
  makeRoomCode,
  type ControllerMessage,
  type RemoteState,
} from '../remote/protocol'
import { roomSocket } from '../remote/relay'

/**
 * Lado pantalla de la sala de jugadores.
 *
 * Al activarse crea una sala con código aleatorio de 8 caracteres y se
 * conecta al relay (Cloudflare Worker): la presencia cuenta cuántos
 * teléfonos de jugadores están conectados, y los mensajes de entrada
 * (join) y movimientos (swap) llegan por WebSocket.
 */
export function useRemoteHost(onMessage: (message: ControllerMessage) => void) {
  const enabled = ref(false)
  const roomCode = ref('')
  const error = ref('')
  /** Teléfonos de jugadores conectados ahora mismo (presencia del relay). */
  const connectedPlayers = ref(0)
  /** El teléfono del facilitador está conectado. */
  const adminConnected = ref(false)

  let socket: WebSocket | null = null
  let latestState: RemoteState | null = null
  let latestAdminState: RemoteState | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  function start(): Promise<void> {
    if (enabled.value) return Promise.resolve()
    error.value = ''
    roomCode.value = makeRoomCode()
    enabled.value = true
    connect()
    return Promise.resolve()
  }

  function connect(): void {
    socket?.close()
    const ws = roomSocket(roomCode.value, 'host')
    socket = ws

    ws.onopen = () => {
      error.value = ''
      sendLatest()
    }

    ws.onmessage = (event) => {
      let message: { type?: string; connected?: { players?: number; admin?: boolean } }
      try {
        message = JSON.parse(String(event.data))
      } catch {
        return
      }
      if (message.type === 'presence' && message.connected) {
        connectedPlayers.value = message.connected.players ?? 0
        adminConnected.value = message.connected.admin ?? false
      } else if (message.type === 'room-taken') {
        // Otra pantalla ya usa este código: genera uno nuevo y reconecta.
        roomCode.value = makeRoomCode()
        connectedPlayers.value = 0
        adminConnected.value = false
        connect()
      } else if (message.type === 'hello') {
        sendLatest()
      } else if (message.type) {
        onMessage(message as ControllerMessage)
      }
    }

    ws.onclose = (event) => {
      if (!enabled.value || socket !== ws || event.code === 4001) return
      error.value = 'Se perdió la conexión de teléfonos. Reconectando…'
      connectedPlayers.value = 0
      adminConnected.value = false
      reconnectTimer = setTimeout(connect, 2000)
    }
    ws.onerror = () => ws.close()
  }

  function stop(): void {
    enabled.value = false
    if (reconnectTimer) clearTimeout(reconnectTimer)
    socket?.close()
    socket = null
    roomCode.value = ''
    connectedPlayers.value = 0
    adminConnected.value = false
  }

  function sendLatest(): void {
    if (socket?.readyState !== WebSocket.OPEN) return
    if (latestState) {
      socket.send(JSON.stringify({ type: 'state', state: latestState }))
    }
    if (latestAdminState) {
      // Con la respuesta: el relay lo entrega solo al facilitador.
      socket.send(JSON.stringify({ type: 'admin-state', state: latestAdminState }))
    }
  }

  /** Guarda el estado más reciente y lo empuja a los teléfonos. */
  function broadcast(state: RemoteState, adminState: RemoteState): void {
    latestState = state
    latestAdminState = adminState
    if (enabled.value) sendLatest()
  }

  function reject(playerId: string, reason: string): void {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'rejected', playerId, reason }))
    }
  }

  return {
    enabled,
    roomCode,
    error,
    connectedPlayers,
    adminConnected,
    start,
    stop,
    broadcast,
    reject,
  }
}

export type UseRemoteHost = ReturnType<typeof useRemoteHost>
