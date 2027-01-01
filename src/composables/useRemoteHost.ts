import { ref } from 'vue'

import type { TeamId } from '../types'
import {
  makeRoomCode,
  type ControllerMessage,
  type ControllerRole,
  type RemoteState,
} from '../remote/protocol'
import { roomSocket } from '../remote/relay'

/**
 * Lado pantalla del control por teléfono.
 *
 * Al activarse crea una sala con código aleatorio de 8 caracteres y se
 * conecta al relay (Cloudflare Worker): la presencia registra qué
 * teléfono ya escaneó su QR y está conectado, y los movimientos de los
 * equipos y del facilitador llegan por WebSocket.
 */
export function useRemoteHost(onMessage: (message: ControllerMessage) => void) {
  const enabled = ref(false)
  const roomCode = ref('')
  const error = ref('')
  const connected = ref<Record<ControllerRole, boolean>>({
    azul: false,
    dorado: false,
    admin: false,
  })

  let socket: WebSocket | null = null
  let latestState: RemoteState | null = null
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
      if (latestState) sendState(latestState)
    }

    ws.onmessage = (event) => {
      let message: { type?: string; connected?: Record<ControllerRole, boolean> }
      try {
        message = JSON.parse(String(event.data))
      } catch {
        return
      }
      if (message.type === 'presence' && message.connected) {
        connected.value = message.connected
      } else if (message.type === 'room-taken') {
        // Otra pantalla ya usa este código: genera uno nuevo y reconecta.
        roomCode.value = makeRoomCode()
        connected.value = { azul: false, dorado: false, admin: false }
        connect()
      } else if (message.type === 'hello') {
        if (latestState) sendState(latestState)
      } else if (message.type) {
        onMessage(message as ControllerMessage)
      }
    }

    ws.onclose = (event) => {
      if (!enabled.value || socket !== ws || event.code === 4001) return
      error.value = 'Se perdió la conexión de teléfonos. Reconectando…'
      connected.value = { azul: false, dorado: false, admin: false }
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
    connected.value = { azul: false, dorado: false, admin: false }
  }

  function sendState(state: RemoteState): void {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'state', state }))
    }
  }

  /** Guarda el estado más reciente y lo empuja a los teléfonos. */
  function broadcast(state: RemoteState): void {
    latestState = state
    if (enabled.value) sendState(state)
  }

  function reject(team: TeamId, reason: string): void {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'rejected', team, reason }))
    }
  }

  return { enabled, roomCode, error, connected, start, stop, broadcast, reject }
}

export type UseRemoteHost = ReturnType<typeof useRemoteHost>
