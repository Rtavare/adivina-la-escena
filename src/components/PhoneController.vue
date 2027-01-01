<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

import type { TeamId } from '../types'
import type {
  ControllerMessage,
  ControllerParams,
  RemoteState,
} from '../remote/protocol'
import { SUPABASE_ANON_KEY, SUPABASE_URL, roomChannel } from '../remote/supabaseConfig'

/**
 * Control del teléfono de un equipo (modo carrera).
 *
 * Muestra la cuadrícula de números del único rompecabezas grande, igual que
 * en pantalla. Los dos equipos juegan a la vez dentro de los 3 minutos:
 * toca dos números y esas piezas se intercambian en la pantalla. Cada
 * pieza correcta se marca ✓ aquí en el teléfono, con el color del equipo
 * que la colocó; gana quien más piezas correctas coloque.
 */
const props = defineProps<{ params: ControllerParams & { team: TeamId } }>()

const status = ref<'connecting' | 'connected' | 'error'>('connecting')
const state = ref<RemoteState | null>(null)
const selected = ref<number | null>(null)
const notice = ref('')

let client: SupabaseClient | null = null
let channel: RealtimeChannel | null = null

const myTeam = computed(() => state.value?.teams.find((t) => t.id === props.params.team))
const otherTeam = computed(() => state.value?.teams.find((t) => t.id !== props.params.team))
const board = computed(() => state.value?.board)
const myCorrect = computed(() => state.value?.board.correctCounts[props.params.team] ?? 0)
const otherCorrect = computed(
  () =>
    state.value?.board.correctCounts[props.params.team === 'azul' ? 'dorado' : 'azul'] ?? 0,
)
const canPlay = computed(() => status.value === 'connected' && state.value?.phase === 'playing')

const phaseText = computed(() => {
  if (status.value === 'connecting') return 'Conectando con la pantalla…'
  if (status.value === 'error')
    return 'No se pudo conectar. Revisa que la pantalla siga abierta y toca Reintentar.'
  if (!state.value) return 'Conectado ✓ Esperando a la pantalla…'
  switch (state.value.phase) {
    case 'start':
      return 'Conectado ✓ Espera a que el líder empiece la carrera.'
    case 'playing':
      return `🏁 ¡Carrera! Toca dos números para intercambiar piezas en la pantalla grande. Cada ✓ es una pieza correcta de tu equipo. Quedan ${state.value.timerDisplay}.`
    case 'completed':
    case 'revealed':
      return state.value.winner === props.params.team
        ? '🏆 ¡Tu equipo colocó más piezas correctas y ganó la carrera! Respondan: ¿qué escena es, quiénes son los personajes y cuál es el mensaje?'
        : state.value.winner
          ? `${otherTeam.value?.name ?? 'El otro equipo'} colocó más piezas correctas. ¡A responder y a la próxima escena!`
          : '⏰ Se acabó el tiempo. Respondan en voz alta la escena, los personajes y el mensaje.'
    case 'final':
      return 'Juego terminado. ¡Gracias por jugar!'
  }
})

function send(message: ControllerMessage): void {
  void channel?.send({ type: 'broadcast', event: 'controller', payload: message })
}

function tapNumber(pos: number): void {
  if (!canPlay.value || !board.value) return
  if (board.value.locked[pos]) return
  notice.value = ''
  if (selected.value === null) {
    selected.value = pos
    navigator.vibrate?.(60) // vibración corta: número seleccionado
  } else if (selected.value === pos) {
    selected.value = null
    navigator.vibrate?.(30)
  } else {
    send({ type: 'swap', team: props.params.team, a: selected.value, b: pos })
    selected.value = null
    navigator.vibrate?.([50, 40, 50]) // intercambio enviado
  }
}

async function connect(): Promise<void> {
  status.value = 'connecting'
  notice.value = ''
  try {
    const { createClient } = await import('@supabase/supabase-js')
    if (channel) await client?.removeChannel(channel)
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    channel = client.channel(roomChannel(props.params.roomCode), {
      config: {
        broadcast: { self: false },
        presence: { key: `controller-${props.params.team}-${Math.random().toString(36).slice(2, 8)}` },
      },
    })
    channel.on('broadcast', { event: 'state' }, ({ payload }) => {
      state.value = payload as RemoteState
      status.value = 'connected'
      if (state.value.phase !== 'playing') selected.value = null
    })
    channel.on('broadcast', { event: 'rejected' }, ({ payload }) => {
      const rejected = payload as { team: TeamId; reason: string }
      if (rejected.team === props.params.team) {
        notice.value = rejected.reason
        selected.value = null
      }
    })
    channel.subscribe(async (subStatus) => {
      if (subStatus === 'SUBSCRIBED') {
        await channel!.track({ role: 'controller', team: props.params.team })
        send({ type: 'hello', team: props.params.team })
      } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
        status.value = 'error'
      }
    })
  } catch {
    status.value = 'error'
  }
}

// Vibración larga cuando MI equipo coloca una pieza correcta (✓ nuevo).
watch(myCorrect, (now, before) => {
  if (before !== undefined && now > before) {
    navigator.vibrate?.([250, 80, 400])
  }
})

onMounted(connect)
onUnmounted(() => {
  if (channel) void client?.removeChannel(channel)
})
</script>

<template>
  <main class="controller" :class="params.team">
    <header>
      <p class="kicker">Adivina la escena · Control del equipo</p>
      <h1>{{ myTeam?.name ?? (params.team === 'azul' ? 'Equipo Azul' : 'Equipo Dorado') }}</h1>
      <p v-if="state" class="meta">
        Escena {{ state.round }} de {{ state.totalRounds }} · Tus ✓:
        {{ myCorrect }} · Rival ✓: {{ otherCorrect }} · Tablero:
        {{ board?.correctCount }} de {{ state.total }} · ⏱ {{ state.timerDisplay }}
      </p>
      <p v-if="state" class="scores">
        <span v-for="team in state.teams" :key="team.id" :class="{ mine: team.id === params.team }">
          {{ team.name }}: <strong>{{ team.score }}</strong>
        </span>
      </p>
    </header>

    <p class="phase" :class="{ turn: canPlay }" aria-live="polite">{{ phaseText }}</p>
    <p v-if="notice" class="notice" role="alert">{{ notice }}</p>
    <p v-if="state?.lastMove" class="last-move">{{ state.lastMove }}</p>

    <div
      v-if="state && state.phase === 'playing'"
      class="grid"
      :style="{ gridTemplateColumns: `repeat(${state.cols}, 1fr)` }"
      role="group"
      aria-label="Posiciones numeradas del rompecabezas"
    >
      <button
        v-for="pos in state.total"
        :key="pos - 1"
        type="button"
        class="number"
        :class="{
          selected: selected === pos - 1,
          locked: board?.locked[pos - 1],
          'locked-mine': board?.lockedBy[pos - 1] === params.team,
          'locked-rival':
            board?.locked[pos - 1] &&
            board?.lockedBy[pos - 1] !== params.team &&
            board?.lockedBy[pos - 1] !== 'screen',
        }"
        :disabled="!canPlay || board?.locked[pos - 1]"
        :aria-label="
          board?.locked[pos - 1]
            ? `Posición ${pos}, ya está correcta`
            : `Posición ${pos}`
        "
        @click="tapNumber(pos - 1)"
      >
        <span class="num">{{ pos }}</span>
        <span v-if="board?.locked[pos - 1]" class="tick" aria-hidden="true">✓</span>
      </button>
    </div>

    <p v-if="selected !== null" class="selected-note">
      Elegiste la posición <strong>{{ selected + 1 }}</strong>. Ahora toca la posición con la que
      quieres intercambiarla.
    </p>

    <div class="actions">
      <button v-if="status === 'error'" type="button" class="btn btn-primary" @click="connect">
        Reintentar conexión
      </button>
    </div>

    <footer>Sala {{ params.roomCode }} · Los números coinciden con los del rompecabezas grande</footer>
  </main>
</template>

<style scoped>
.controller {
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
  font-size: clamp(2rem, 9vw, 3rem);
  line-height: 1.05;
}

.controller.azul h1 {
  color: #7db4ff;
}

.controller.dorado h1 {
  color: var(--gold-light);
}

.meta,
.scores {
  margin: 0.3rem 0;
  font-weight: 700;
  color: var(--muted);
}

.scores {
  display: flex;
  justify-content: center;
  gap: 1.2rem;
  flex-wrap: wrap;
}

.scores .mine {
  color: var(--white);
}

.phase {
  margin: 1.1rem auto;
  padding: 0.9rem 1.1rem;
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid var(--line);
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.45;
}

.phase.turn {
  border-color: var(--gold);
  background: rgba(245, 179, 1, 0.14);
}

.notice {
  color: #ffb3b3;
  font-weight: 800;
}

.last-move {
  color: var(--muted);
  font-weight: 700;
}

.grid {
  display: grid;
  gap: 0.55rem;
  margin: 1rem auto;
}

.number {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: 14px;
  border: 3px solid var(--line);
  background: var(--navy-800);
  color: var(--white);
  font: inherit;
  font-size: clamp(1.6rem, 8vw, 2.4rem);
  font-weight: 900;
  cursor: pointer;
  touch-action: manipulation;
}

.controller.azul .number:not(:disabled) {
  border-color: var(--blue);
}

.controller.dorado .number:not(:disabled) {
  border-color: var(--gold);
}

.number.selected {
  background: var(--gold);
  color: var(--ink);
  transform: scale(1.05);
}

.number.locked {
  background: rgba(245, 179, 1, 0.2);
  color: var(--gold-light);
}

/* Correcta de MI equipo: se marca ✓ en el teléfono apenas se coloca. */
.controller.azul .number.locked-mine {
  background: #2f7fe0;
  border-color: #7db4ff;
  color: var(--white);
}

.controller.dorado .number.locked-mine {
  background: var(--gold);
  border-color: var(--gold-light);
  color: var(--ink);
}

.number.locked-rival {
  background: rgba(255, 255, 255, 0.08);
  color: var(--muted);
}

.number .tick {
  position: absolute;
  top: 2px;
  right: 8px;
  font-size: 0.62em;
  font-weight: 900;
}

.number:disabled {
  opacity: 0.85;
  cursor: default;
}

.selected-note {
  font-size: 1.1rem;
  font-weight: 700;
}

.actions {
  display: flex;
  justify-content: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  margin-top: 1rem;
}

footer {
  margin-top: 1.6rem;
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 600;
}
</style>
