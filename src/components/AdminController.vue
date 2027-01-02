<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

import Leaderboard from './Leaderboard.vue'
import { rankFinal, rankRound } from '../game/players'
import type {
  AdminAction,
  ControllerMessage,
  ControllerParams,
  RemoteState,
} from '../remote/protocol'
import { roomSocket } from '../remote/relay'

/**
 * Teléfono del facilitador (solo el líder): corre el juego sin tocar la
 * computadora del proyector — empezar, tiempo, pistas, terminar ronda,
 * revelar, siguiente escena y reiniciar. Ve la respuesta de la escena
 * (llega en `admin-state`, que el relay entrega solo a este teléfono)
 * y la tabla de posiciones de los jugadores.
 */
const props = defineProps<{ params: ControllerParams }>()

const status = ref<'connecting' | 'connected' | 'error'>('connecting')
/** Confirmación en dos toques para Terminar juego. */
const confirmEndGame = ref(false)
const state = ref<RemoteState | null>(null)

let socket: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null

const ranked = computed(() =>
  state.value?.phase === 'final'
    ? rankFinal(state.value.players)
    : rankRound(state.value?.players ?? []),
)

const phaseLabel = computed(() => {
  switch (state.value?.phase) {
    case 'start':
      return 'Listo para empezar'
    case 'playing':
      return '🧩 Jugando'
    case 'completed':
      return 'Ronda terminada — a responder'
    case 'revealed':
      return 'Respuesta revelada'
    case 'final':
      return 'Juego terminado'
    default:
      return 'Esperando a la pantalla…'
  }
})

function send(message: ControllerMessage): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
  navigator.vibrate?.(30)
}

function act(action: AdminAction): void {
  if (action !== 'end-game') confirmEndGame.value = false
  send({ type: 'admin', action })
}

function endGame(): void {
  if (!confirmEndGame.value) {
    confirmEndGame.value = true
    navigator.vibrate?.([80, 40, 80])
    return
  }
  confirmEndGame.value = false
  act('end-game')
}

function connect(): void {
  status.value = 'connecting'
  socket?.close()
  const ws = roomSocket(props.params.roomCode, 'admin')
  socket = ws
  let opened = false

  ws.onopen = () => {
    opened = true
    send({ type: 'hello', team: 'admin' })
  }
  ws.onmessage = (event) => {
    let message: { type?: string; state?: RemoteState }
    try {
      message = JSON.parse(String(event.data))
    } catch {
      return
    }
    if ((message.type === 'admin-state' || message.type === 'state') && message.state) {
      // admin-state trae la respuesta; state (sin respuesta) no la pisa.
      if (message.type === 'admin-state' || !state.value?.sceneInfo) {
        state.value = message.state
      } else {
        state.value = { ...message.state, sceneInfo: state.value.sceneInfo }
      }
      status.value = 'connected'
    }
  }
  ws.onclose = () => {
    if (socket !== ws) return
    if (!opened) {
      status.value = 'error'
      return
    }
    status.value = 'connecting'
    reconnectTimer = setTimeout(connect, 2000)
  }
  ws.onerror = () => ws.close()
}

onMounted(connect)
onUnmounted(() => {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  socket?.close()
})
</script>

<template>
  <main class="admin">
    <header>
      <p class="kicker">Adivina la escena · Facilitador</p>
      <h1>🎛️ Control del juego</h1>
      <p class="meta">
        <template v-if="status === 'connecting'">Conectando con la pantalla…</template>
        <template v-else-if="status === 'error'">No se pudo conectar.</template>
        <template v-else-if="state">
          Escena {{ state.round }} de {{ state.totalRounds }} · {{ phaseLabel }} · ⏱
          {{ state.timerDisplay }} · 📱 {{ state.players.length }}
          {{ state.players.length === 1 ? 'jugador' : 'jugadores' }}
        </template>
        <template v-else>Conectado ✓ Esperando a la pantalla…</template>
      </p>
    </header>

    <button v-if="status === 'error'" type="button" class="btn btn-primary" @click="connect">
      Reintentar conexión
    </button>

    <template v-if="state">
      <section v-if="state.sceneInfo" class="card-block">
        <h2>Respuesta (solo para ti)</h2>
        <p class="answer">
          <strong>{{ state.sceneInfo.title }}</strong> — {{ state.sceneInfo.reference }}<br />
          Personajes: {{ state.sceneInfo.characters }}<br />
          Mensaje: {{ state.sceneInfo.message }}
        </p>
        <p v-if="state.winnerId" class="winner">
          🏆 Ganó la escena:
          {{ state.players.find((p) => p.id === state!.winnerId)?.name }}
        </p>
      </section>

      <section class="card-block">
        <h2>Correr el juego</h2>
        <div class="grid-actions">
          <button
            v-if="state.phase === 'start' || state.phase === 'final'"
            type="button"
            class="btn btn-primary"
            @click="act('start-game')"
          >
            ▶ Empezar el juego
          </button>
          <template v-if="state.phase === 'playing'">
            <button type="button" class="btn btn-primary" @click="act('timer-toggle')">
              {{ state.timerRunning ? '⏸ Pausar tiempo' : '▶ Iniciar tiempo' }}
            </button>
            <button type="button" class="btn" @click="act('hint')">
              💡 Pista ({{ state.cluesShown }}/{{ state.totalClues }})
            </button>
            <button type="button" class="btn" @click="act('timer-reset')">
              ↺ Reiniciar tiempo
            </button>
            <button type="button" class="btn" @click="act('end-round')">
              ⏹ Terminar ronda
            </button>
          </template>
          <button
            v-if="state.phase === 'completed'"
            type="button"
            class="btn btn-primary"
            @click="act('reveal')"
          >
            👁 Revelar respuesta
          </button>
          <button
            v-if="state.phase === 'revealed'"
            type="button"
            class="btn btn-primary"
            @click="act('next')"
          >
            {{ state.round >= state.totalRounds ? '🏆 Ver podio final' : '➡ Siguiente escena' }}
          </button>
          <button
            v-if="state.phase === 'playing' || state.phase === 'completed' || state.phase === 'revealed'"
            type="button"
            class="btn end-game"
            :class="{ confirming: confirmEndGame }"
            @click="endGame"
            @blur="confirmEndGame = false"
          >
            {{ confirmEndGame ? '¿Seguro? Toca otra vez: termina para todos' : '🏁 Terminar juego' }}
          </button>
          <p v-if="state.phase === 'final'" class="ended-note" aria-live="polite">
            🏁 Juego terminado: el podio está en la pantalla grande y cada
            teléfono recibió el aviso. Toca Empezar el juego para otra partida.
          </p>
          <button type="button" class="btn btn-ghost" @click="act('restart')">
            Reiniciar juego
          </button>
        </div>
      </section>

      <section class="card-block">
        <h2>📊 Jugadores</h2>
        <Leaderboard :players="ranked" :total="state.total" show-round-score />
      </section>
    </template>

    <footer>Sala {{ params.roomCode }} · Este QR es solo para el líder</footer>
  </main>
</template>

<style scoped>
.admin {
  max-width: 560px;
  margin: 0 auto;
  padding: 1.2rem 1rem 2rem;
  text-align: center;
}

.kicker {
  margin: 0;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-size: 0.8rem;
  color: var(--muted);
}

h1 {
  margin: 0.3rem 0;
  font-size: clamp(1.9rem, 8vw, 2.7rem);
  color: var(--gold-light);
}

.meta {
  font-weight: 700;
  color: var(--muted);
}

.card-block {
  margin: 1.1rem auto;
  padding: 1rem 1.1rem;
  border-radius: var(--radius);
  border: 2px solid var(--line);
  background: rgba(255, 255, 255, 0.05);
  text-align: left;
}

.card-block h2 {
  margin: 0 0 0.7rem;
  text-align: center;
  color: var(--gold-light);
}

.answer {
  line-height: 1.6;
  font-weight: 600;
  margin: 0;
}

.winner {
  font-weight: 900;
  color: #7ee2a0;
}

.grid-actions {
  display: grid;
  gap: 0.6rem;
}

.grid-actions .btn {
  width: 100%;
  min-height: 3.2rem;
  font-size: 1.1rem;
}

.end-game {
  border-color: #ff8a8a;
}

.end-game.confirming {
  background: rgba(220, 60, 60, 0.3);
  color: #ffd7d7;
}

.ended-note {
  margin: 0;
  font-weight: 800;
  line-height: 1.45;
  color: #7ee2a0;
}

footer {
  margin-top: 1.6rem;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 600;
}
</style>
