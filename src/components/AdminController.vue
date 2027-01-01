<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

import { SCORE_LABELS, SCORE_POINTS, type ScoreCategory, type TeamId } from '../types'
import type {
  AdminAction,
  ControllerMessage,
  ControllerParams,
  RemoteState,
} from '../remote/protocol'
import { SUPABASE_ANON_KEY, SUPABASE_URL, roomChannel } from '../remote/supabaseConfig'

/**
 * Control del facilitador (QR admin): corre el juego desde el teléfono sin
 * tocar la computadora del proyector. Ve la respuesta de la escena, el
 * temporizador, el progreso del tablero grande y asigna los puntos.
 */
const props = defineProps<{ params: ControllerParams }>()

const status = ref<'connecting' | 'connected' | 'error'>('connecting')
const state = ref<RemoteState | null>(null)

let client: SupabaseClient | null = null
let channel: RealtimeChannel | null = null

const categories: ScoreCategory[] = ['escena', 'personajes', 'mensaje']

const phaseLabel = computed(() => {
  switch (state.value?.phase) {
    case 'start':
      return 'Listo para empezar'
    case 'playing':
      return '🏁 Carrera en curso'
    case 'completed':
      return 'Escena completada — a responder'
    case 'revealed':
      return 'Respuesta revelada — asigna puntos'
    case 'final':
      return 'Juego terminado'
    default:
      return 'Esperando a la pantalla…'
  }
})

function send(message: ControllerMessage): void {
  void channel?.send({ type: 'broadcast', event: 'controller', payload: message })
  navigator.vibrate?.(30)
}

function act(action: AdminAction): void {
  send({ type: 'admin', action })
}

function award(team: TeamId, category: ScoreCategory): void {
  send({ type: 'award', team, category })
}

async function connect(): Promise<void> {
  status.value = 'connecting'
  try {
    const { createClient } = await import('@supabase/supabase-js')
    if (channel) await client?.removeChannel(channel)
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    channel = client.channel(roomChannel(props.params.roomCode), {
      config: {
        broadcast: { self: false },
        presence: { key: `controller-admin-${Math.random().toString(36).slice(2, 8)}` },
      },
    })
    channel.on('broadcast', { event: 'state' }, ({ payload }) => {
      state.value = payload as RemoteState
      status.value = 'connected'
    })
    channel.subscribe(async (subStatus) => {
      if (subStatus === 'SUBSCRIBED') {
        await channel!.track({ role: 'controller', team: 'admin' })
        send({ type: 'hello', team: 'admin' })
      } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
        status.value = 'error'
      }
    })
  } catch {
    status.value = 'error'
  }
}

onMounted(connect)
onUnmounted(() => {
  if (channel) void client?.removeChannel(channel)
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
          {{ state.timerDisplay }}
        </template>
        <template v-else>Conectado ✓ Esperando a la pantalla…</template>
      </p>
    </header>

    <button v-if="status === 'error'" type="button" class="btn btn-primary" @click="connect">
      Reintentar conexión
    </button>

    <template v-if="state">
      <section class="card-block">
        <h2>Respuesta (solo para ti)</h2>
        <p class="answer">
          <strong>{{ state.sceneInfo.title }}</strong> — {{ state.sceneInfo.reference }}<br />
          Personajes: {{ state.sceneInfo.characters }}<br />
          Mensaje: {{ state.sceneInfo.message }}
        </p>
        <p v-if="state.winner" class="winner">
          🏆 Ganó la carrera:
          {{ state.teams.find((t) => t.id === state!.winner)?.name }}
        </p>
        <p class="progress-line">
          <span v-for="team in state.teams" :key="team.id">
            {{ team.name }}: {{ state.board.correctCounts[team.id] }}/{{ state.total }} piezas ·
            {{ team.score }} pts
          </span>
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
            <button type="button" class="btn" @click="act('shuffle')">🔀 Mezclar de nuevo</button>
            <button type="button" class="btn" @click="act('complete')">✅ Completar escena</button>
            <button type="button" class="btn" @click="act('timer-reset')">↺ Reiniciar tiempo</button>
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
            {{ state.round >= state.totalRounds ? '🏆 Ver ganador final' : '➡ Siguiente escena' }}
          </button>
          <button type="button" class="btn btn-ghost" @click="act('restart')">
            Reiniciar juego
          </button>
        </div>
      </section>

      <section
        v-if="state.phase === 'completed' || state.phase === 'revealed'"
        class="card-block"
      >
        <h2>Puntos (toca para dar o quitar)</h2>
        <div v-for="team in state.teams" :key="team.id" class="award-team" :class="team.id">
          <h3>{{ team.name }} · {{ team.score }} pts</h3>
          <div class="award-row">
            <button
              v-for="category in categories"
              :key="category"
              type="button"
              class="btn award"
              :class="{ active: state.awards[team.id][category] }"
              @click="award(team.id, category)"
            >
              {{ SCORE_LABELS[category] }} +{{ SCORE_POINTS[category] }}
            </button>
          </div>
        </div>
      </section>
    </template>

    <footer>Sala {{ params.roomCode }} · Solo el facilitador debe escanear este QR</footer>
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
  font-size: clamp(1.9rem, 8vw, 2.6rem);
  color: var(--gold-light);
}

.meta {
  font-weight: 700;
  color: var(--muted);
  line-height: 1.5;
}

.card-block {
  margin: 1rem auto;
  padding: 1rem;
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid var(--line);
  text-align: left;
}

.card-block h2 {
  margin: 0 0 0.7rem;
  font-size: 1.15rem;
  color: var(--gold-light);
  text-align: center;
}

.answer {
  margin: 0;
  line-height: 1.6;
  font-size: 1.05rem;
}

.winner {
  font-weight: 900;
  color: var(--gold-light);
}

.progress-line {
  display: grid;
  gap: 0.25rem;
  font-weight: 700;
  color: var(--muted);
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

.award-team h3 {
  margin: 0.8rem 0 0.45rem;
}

.award-team.azul h3 {
  color: #7db4ff;
}

.award-team.dorado h3 {
  color: var(--gold-light);
}

.award-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.award.active {
  background: var(--gold);
  border-color: var(--gold);
  color: var(--ink);
}

footer {
  margin-top: 1.4rem;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 600;
}
</style>
