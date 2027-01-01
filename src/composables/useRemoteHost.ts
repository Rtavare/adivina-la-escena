import { ref } from 'vue'
import type { DataConnection, Peer } from 'peerjs'

import type { TeamId } from '../types'
import {
  hostPeerId,
  makeRoomCode,
  type ControllerMessage,
  type HostMessage,
  type RemoteState,
} from '../remote/protocol'

/**
 * Lado pantalla del control por teléfono.
 *
 * Al activarse crea una sala con código corto y espera dos conexiones
 * WebRTC (una por equipo) usando el broker público de PeerJS solo para
 * presentarse; los movimientos viajan directo teléfono → pantalla.
 * PeerJS se carga dinámicamente para no pesar en la carga inicial del juego.
 */
export function useRemoteHost(onMessage: (message: ControllerMessage) => void) {
  const enabled = ref(false)
  const roomCode = ref('')
  const error = ref('')
  const connected = ref<Record<TeamId, boolean>>({ azul: false, dorado: false })

  let peer: Peer | null = null
  const connections = new Map<TeamId, DataConnection>()
  let latestState: RemoteState | null = null

  async function start(): Promise<void> {
    if (enabled.value) return
    error.value = ''
    roomCode.value = makeRoomCode()
    enabled.value = true
    try {
      const { Peer } = await import('peerjs')
      peer = new Peer(hostPeerId(roomCode.value))
      peer.on('connection', (conn) => {
        conn.on('data', (raw) => {
          const message = raw as ControllerMessage
          if (message.type === 'hello') {
            const previous = connections.get(message.team)
            if (previous && previous !== conn) previous.close()
            connections.set(message.team, conn)
            connected.value = { ...connected.value, [message.team]: true }
            if (latestState) send(message.team, { type: 'state', state: latestState })
          } else {
            onMessage(message)
          }
        })
        conn.on('close', () => {
          for (const [team, current] of connections) {
            if (current === conn) {
              connections.delete(team)
              connected.value = { ...connected.value, [team]: false }
            }
          }
        })
      })
      peer.on('error', (err) => {
        error.value =
          err.type === 'unavailable-id'
            ? 'Ese código de sala ya está en uso. Desactiva y vuelve a activar los teléfonos.'
            : 'No se pudo abrir la sala de teléfonos. Revisa la conexión a internet.'
      })
    } catch {
      error.value = 'No se pudo cargar el control por teléfono.'
      enabled.value = false
    }
  }

  function stop(): void {
    for (const conn of connections.values()) conn.close()
    connections.clear()
    peer?.destroy()
    peer = null
    enabled.value = false
    roomCode.value = ''
    connected.value = { azul: false, dorado: false }
  }

  function send(team: TeamId, message: HostMessage): void {
    const conn = connections.get(team)
    if (conn?.open) conn.send(message)
  }

  /** Guarda el estado más reciente y lo empuja a ambos teléfonos. */
  function broadcast(state: RemoteState): void {
    latestState = state
    if (!enabled.value) return
    send('azul', { type: 'state', state })
    send('dorado', { type: 'state', state })
  }

  function reject(team: TeamId, reason: string): void {
    send(team, { type: 'rejected', reason })
  }

  return { enabled, roomCode, error, connected, start, stop, broadcast, reject }
}

export type UseRemoteHost = ReturnType<typeof useRemoteHost>
