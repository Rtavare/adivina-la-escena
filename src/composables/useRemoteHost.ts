import { ref } from 'vue'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

import type { TeamId } from '../types'
import type { ControllerRole } from '../remote/protocol'
import {
  makeRoomCode,
  type ControllerMessage,
  type RemoteState,
} from '../remote/protocol'
import { SUPABASE_ANON_KEY, SUPABASE_URL, roomChannel } from '../remote/supabaseConfig'

/**
 * Lado pantalla del control por teléfono.
 *
 * Al activarse crea una sala con código corto y se une a un canal Realtime
 * (Supabase broadcast + presence): la presencia registra qué teléfono de
 * equipo ya escaneó su QR y está conectado, y los movimientos llegan por
 * broadcast. No se guarda nada en base de datos.
 */
export function useRemoteHost(onMessage: (message: ControllerMessage) => void) {
  const enabled = ref(false)
  const roomCode = ref('')
  const error = ref('')
  const connected = ref<Record<ControllerRole, boolean>>({ azul: false, dorado: false, admin: false })

  let client: SupabaseClient | null = null
  let channel: RealtimeChannel | null = null
  let latestState: RemoteState | null = null
  const hostKey = `host-${Math.random().toString(36).slice(2, 10)}`

  async function start(): Promise<void> {
    if (enabled.value) return
    error.value = ''
    roomCode.value = makeRoomCode()
    enabled.value = true
    try {
      const { createClient } = await import('@supabase/supabase-js')
      client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
      channel = client.channel(roomChannel(roomCode.value), {
        config: { broadcast: { self: false }, presence: { key: hostKey } },
      })

      channel.on('presence', { event: 'sync' }, () => {
        const presence = channel!.presenceState<{ role: string; team?: ControllerRole }>()
        // Si otra pantalla ya usa este código, genera uno nuevo automáticamente.
        const otherHosts = Object.entries(presence).filter(
          ([key, entries]) => key !== hostKey && entries.some((e) => e.role === 'host'),
        )
        if (otherHosts.length > 0) {
          void restartWithNewCode()
          return
        }
        const teams: Record<ControllerRole, boolean> = { azul: false, dorado: false, admin: false }
        for (const entries of Object.values(presence)) {
          for (const entry of entries) {
            if (entry.role === 'controller' && entry.team) teams[entry.team] = true
          }
        }
        connected.value = teams
      })

      channel.on('broadcast', { event: 'controller' }, ({ payload }) => {
        const message = payload as ControllerMessage
        if (message.type === 'hello') {
          if (latestState) void sendState(latestState)
        } else {
          onMessage(message)
        }
      })

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel!.track({ role: 'host' })
          if (latestState) void sendState(latestState)
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          error.value = 'No se pudo abrir la sala de teléfonos. Revisa la conexión a internet.'
        }
      })
    } catch {
      error.value = 'No se pudo cargar el control por teléfono.'
      enabled.value = false
    }
  }

  async function restartWithNewCode(): Promise<void> {
    if (channel) await client?.removeChannel(channel)
    channel = null
    enabled.value = false
    connected.value = { azul: false, dorado: false, admin: false }
    await start()
  }

  function stop(): void {
    if (channel) void client?.removeChannel(channel)
    channel = null
    client = null
    enabled.value = false
    roomCode.value = ''
    connected.value = { azul: false, dorado: false, admin: false }
  }

  async function sendState(state: RemoteState): Promise<void> {
    await channel?.send({ type: 'broadcast', event: 'state', payload: state })
  }

  /** Guarda el estado más reciente y lo empuja a ambos teléfonos. */
  function broadcast(state: RemoteState): void {
    latestState = state
    if (enabled.value && channel) void sendState(state)
  }

  function reject(team: TeamId, reason: string): void {
    void channel?.send({
      type: 'broadcast',
      event: 'rejected',
      payload: { team, reason },
    })
  }

  return { enabled, roomCode, error, connected, start, stop, broadcast, reject }
}

export type UseRemoteHost = ReturnType<typeof useRemoteHost>
