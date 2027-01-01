<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { DataConnection, Peer } from 'peerjs'

import {
  hostPeerId,
  type ControllerMessage,
  type ControllerParams,
  type HostMessage,
  type RemoteState,
} from '../remote/protocol'

/**
 * Control del teléfono de un equipo.
 *
 * Muestra la cuadrícula de posiciones numeradas igual que el rompecabezas
 * en pantalla (1 arriba a la izquierda, en orden de lectura). El equipo toca
 * dos números y la pantalla intercambia esas piezas. Solo puede mover en su
 * turno; las posiciones ya correctas llegan bloqueadas con ✓.
 */
const props = defineProps<{ params: ControllerParams }>()

const status = ref<'connecting' | 'connected' | 'error'>('connecting')
const state = ref<RemoteState | null>(null)
const selected = ref<number | null>(null)
const notice = ref('')

let peer: Peer | null = null
let conn: DataConnection | null = null

const myTeam = computed(() => state.value?.teams.find((t) => t.id === props.params.team))
const otherTeam = computed(() => state.value?.teams.find((t) => t.id !== props.params.team))
const isMyTurn = computed(
  () => state.value?.phase === 'playing' && state.value.activeTeam === props.params.team,
)
const canPlay = computed(() => status.value === 'connected' && isMyTurn.value)

const phaseText = computed(() => {
  if (status.value === 'connecting') return 'Conectando con la pantalla…'
  if (status.value === 'error') return 'No se pudo conectar. Revisa que la pantalla siga abierta y toca Reintentar.'
  if (!state.value) return 'Conectado. Esperando el juego…'
  switch (state.value.phase) {
    case 'start':
      return 'Conectado ✓ Espera a que el líder empiece el juego.'
    case 'playing':
      return isMyTurn.value
        ? '¡Es tu turno! Toca dos números para intercambiar esas piezas.'
        : `Turno de ${otherTeam.value?.name ?? 'el otro equipo'}. Mira la pantalla 👀`
    case 'completed':
    case 'revealed':
      return '¡Escena completada! Respondan en voz alta: ¿qué escena es, quiénes son los personajes y cuál es el mensaje?'
    case 'final':
      return 'Juego terminado. ¡Gracias por jugar!'
  }
})

function send(message: ControllerMessage): void {
  if (conn?.open) conn.send(message)
}

function tapNumber(pos: number): void {
  if (!canPlay.value || !state.value) return
  if (state.value.locked[pos]) return
  notice.value = ''
  if (selected.value === null) {
    selected.value = pos
    navigator.vibrate?.(30)
  } else if (selected.value === pos) {
    selected.value = null
  } else {
    send({ type: 'swap', team: props.params.team, a: selected.value, b: pos })
    selected.value = null
    navigator.vibrate?.([40, 40, 40])
  }
}

function passTurn(): void {
  if (!canPlay.value) return
  selected.value = null
  send({ type: 'pass', team: props.params.team })
}

async function connect(): Promise<void> {
  status.value = 'connecting'
  notice.value = ''
  try {
    const { Peer } = await import('peerjs')
    peer?.destroy()
    peer = new Peer()
    peer.on('open', () => {
      conn = peer!.connect(hostPeerId(props.params.roomCode), { reliable: true })
      conn.on('open', () => {
        status.value = 'connected'
        send({ type: 'hello', team: props.params.team })
      })
      conn.on('data', (raw) => {
        const message = raw as HostMessage
        if (message.type === 'state') {
          state.value = message.state
          if (!isMyTurn.value) selected.value = null
        } else if (message.type === 'rejected') {
          notice.value = message.reason
          selected.value = null
        }
      })
      conn.on('close', () => {
        if (status.value === 'connected') status.value = 'error'
      })
      conn.on('error', () => {
        status.value = 'error'
      })
    })
    peer.on('error', () => {
      status.value = 'error'
    })
  } catch {
    status.value = 'error'
  }
}

onMounted(connect)
onUnmounted(() => peer?.destroy())
</script>

<template>
  <main class="controller" :class="params.team">
    <header>
      <p class="kicker">Adivina la escena · Control del equipo</p>
      <h1>{{ myTeam?.name ?? (params.team === 'azul' ? 'Equipo Azul' : 'Equipo Dorado') }}</h1>
      <p v-if="state" class="meta">
        Escena {{ state.round }} de {{ state.totalRounds }} · Piezas correctas:
        {{ state.correctCount }} de {{ state.total }}
      </p>
      <p v-if="state" class="scores">
        <span v-for="team in state.teams" :key="team.id" :class="{ mine: team.id === params.team }">
          {{ team.name }}: <strong>{{ team.score }}</strong>
        </span>
      </p>
    </header>

    <p class="phase" :class="{ turn: isMyTurn }" aria-live="polite">{{ phaseText }}</p>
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
          locked: state.locked[pos - 1],
        }"
        :disabled="!canPlay || state.locked[pos - 1]"
        :aria-label="
          state.locked[pos - 1]
            ? `Posición ${pos}, ya está correcta`
            : `Posición ${pos}`
        "
        @click="tapNumber(pos - 1)"
      >
        {{ state.locked[pos - 1] ? '✓' : pos }}
      </button>
    </div>

    <p v-if="selected !== null" class="selected-note">
      Elegiste la posición <strong>{{ selected + 1 }}</strong>. Ahora toca la posición con la que
      quieres intercambiarla.
    </p>

    <div class="actions">
      <button v-if="state?.phase === 'playing'" type="button" class="btn" :disabled="!canPlay" @click="passTurn">
        Pasar turno
      </button>
      <button v-if="status === 'error'" type="button" class="btn btn-primary" @click="connect">
        Reintentar conexión
      </button>
    </div>

    <footer>Sala {{ params.roomCode }} · Los números coinciden con los de la pantalla</footer>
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

.number:disabled {
  opacity: 0.55;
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
