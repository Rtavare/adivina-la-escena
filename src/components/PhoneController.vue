<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import Leaderboard from './Leaderboard.vue'
import PuzzleBoard from './PuzzleBoard.vue'
import { SCENES } from '../data/scenes'
import { rankFinal, rankOf, rankRound } from '../game/players'
import type {
  ControllerMessage,
  PlayerAction,
  ControllerParams,
  RemoteState,
} from '../remote/protocol'
import { roomSocket } from '../remote/relay'

/**
 * Teléfono de un jugador (modo individual estilo Kahoot).
 *
 * Escanea el QR, escribe su nombre y entra: su rompecabezas completo
 * vive aquí, en su pantalla. Toca dos piezas (o arrastra una) para
 * intercambiarlas; cada pieza correcta se bloquea con ✓, el contador
 * sigue subiendo y el teléfono vibra largo al acertar. Nombre e ID se
 * guardan en localStorage: si se desconecta, vuelve como el mismo
 * jugador con su tablero y sus puntos.
 */
const props = defineProps<{ params: ControllerParams }>()

const NAME_KEY = 'adivina-la-escena:nombre'
const ID_KEY = 'adivina-la-escena:jugador'

function loadPlayerId(): string {
  let id = localStorage.getItem(ID_KEY)
  if (!id) {
    id =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `p-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(ID_KEY, id)
  }
  return id
}

const playerId = loadPlayerId()
const name = ref(localStorage.getItem(NAME_KEY) ?? '')
const joined = ref(name.value.trim().length > 0)

const status = ref<'connecting' | 'connected' | 'error'>('connecting')
const state = ref<RemoteState | null>(null)
const selected = ref<number | null>(null)
const notice = ref('')
/** Confirmación en dos toques para Terminar juego en el duelo. */
const confirmEndGame = ref(false)

let socket: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null

const me = computed(() => state.value?.players.find((p) => p.id === playerId) ?? null)
const scene = computed(() => SCENES[state.value?.sceneIndex ?? 0]!)
const myCorrect = computed(() => me.value?.correctCount ?? 0)
const rankedRound = computed(() => rankRound(state.value?.players ?? []))
const myRank = computed(() => rankOf(rankedRound.value, playerId))
const finalRanked = computed(() => rankFinal(state.value?.players ?? []))
const myFinalRank = computed(() => rankOf(finalRanked.value, playerId))
const canPlay = computed(
  () =>
    status.value === 'connected' &&
    state.value?.phase === 'playing' &&
    me.value !== null &&
    !me.value.finished,
)

const phaseText = computed(() => {
  if (!joined.value) return 'Escribe tu nombre y entra a jugar. ¡Así de fácil! 🎉'
  if (status.value === 'connecting') return 'Conectando con la pantalla…'
  if (status.value === 'error')
    return 'No se pudo conectar. Revisa que la pantalla siga abierta y toca Reintentar.'
  if (!state.value) return 'Conectado ✓ Esperando a la pantalla…'
  switch (state.value.phase) {
    case 'start':
      return state.value.mode === 'duel'
        ? state.value.players.length >= 2
          ? `⚔️ ¡Ya están los dos duelistas, ${name.value}! Toca Empezar el duelo cuando estés listo/a.`
          : `⚔️ ¡Ya estás dentro, ${name.value}! Esperando a tu rival…`
        : `¡Ya estás dentro, ${name.value}! 🎉 Espera a que el líder empiece. Mira la pantalla grande: ahí va saliendo quién más ha entrado.`
    case 'playing':
      return me.value?.finished
        ? '🏁 ¡Completaste tu rompecabezas! Ahora a esperar a los demás y a adivinar la escena.'
        : `🧩 ¡A armar! Toca dos piezas para cambiarlas de lugar. Cada ✓ suma 10 puntos. Quedan ${state.value.timerDisplay}.`
    case 'completed':
      return state.value.winnerId === playerId
        ? '🏆 ¡Ganaste esta escena! Y ahora, entre todos: ¿qué escena es, quiénes aparecen y qué nos enseña?'
        : '⏰ ¡Se acabó! Entre todos: ¿qué escena es, quiénes aparecen y qué nos enseña?'
    case 'revealed':
      return state.value.sceneInfo
        ? `👁 Era: ${state.value.sceneInfo.title} (${state.value.sceneInfo.reference}). ${state.value.sceneInfo.message}`
        : '👁 Respuesta revelada en la pantalla grande.'
    case 'final':
      return myFinalRank.value === 1
        ? '🏆 ¡Campeón o campeona del juego! ¡Felicidades!'
        : '🏁 El juego terminó. ¡Gracias por jugar! 🙌'
  }
})

function send(message: ControllerMessage): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

function join(): void {
  const clean = name.value.trim().slice(0, 24)
  if (!clean) return
  name.value = clean
  localStorage.setItem(NAME_KEY, clean)
  joined.value = true
  send({ type: 'join', playerId, name: clean })
  navigator.vibrate?.(60)
}

function duelAct(action: PlayerAction): void {
  if (action !== 'end-game') confirmEndGame.value = false
  send({ type: 'player-action', playerId, action })
  navigator.vibrate?.(40)
}

function duelEndGame(): void {
  if (!confirmEndGame.value) {
    confirmEndGame.value = true
    navigator.vibrate?.([80, 40, 80])
    return
  }
  confirmEndGame.value = false
  duelAct('end-game')
}

function sendSwap(a: number, b: number): void {
  if (!canPlay.value) return
  notice.value = ''
  send({ type: 'swap', playerId, a, b })
  selected.value = null
  navigator.vibrate?.([50, 40, 50]) // intercambio enviado
}

function tapPiece(pos: number): void {
  if (!canPlay.value || !me.value) return
  if (me.value.pieces[pos] === pos) return // ya está correcta y bloqueada
  notice.value = ''
  if (selected.value === null) {
    selected.value = pos
    navigator.vibrate?.(60) // vibración corta: pieza seleccionada
  } else if (selected.value === pos) {
    selected.value = null
    navigator.vibrate?.(30)
  } else {
    sendSwap(selected.value, pos)
  }
}

function connect(): void {
  status.value = 'connecting'
  notice.value = ''
  socket?.close()
  const ws = roomSocket(props.params.roomCode, 'player')
  socket = ws
  let opened = false

  ws.onopen = () => {
    opened = true
    if (joined.value) send({ type: 'join', playerId, name: name.value })
  }
  ws.onmessage = (event) => {
    let message: { type?: string; state?: RemoteState; playerId?: string; reason?: string }
    try {
      message = JSON.parse(String(event.data))
    } catch {
      return
    }
    if (message.type === 'state' && message.state) {
      state.value = message.state
      status.value = 'connected'
      if (state.value.phase !== 'playing') selected.value = null
      // Si la pantalla reinició y ya no me conoce, vuelvo a entrar.
      if (
        joined.value &&
        !state.value.players.some((p) => p.id === playerId)
      ) {
        send({ type: 'join', playerId, name: name.value })
      }
    } else if (message.type === 'rejected' && message.playerId === playerId) {
      notice.value = message.reason ?? ''
      selected.value = null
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

// Aviso claro al terminar: vibración larga cuando llega el final.
watch(
  () => state.value?.phase,
  (now, before) => {
    if (now === 'final' && before && before !== 'final') {
      navigator.vibrate?.([300, 100, 300, 100, 500])
    }
  },
)

// Vibración larga cuando coloco una pieza correcta (✓ nuevo).
watch(myCorrect, (now, before) => {
  if (before !== undefined && now > before) {
    navigator.vibrate?.([250, 80, 400])
  }
})

onMounted(connect)
onUnmounted(() => {
  if (reconnectTimer) clearTimeout(reconnectTimer)
  socket?.close()
})
</script>

<template>
  <main class="player">
    <header>
      <p class="kicker">Adivina la escena</p>
      <h1>{{ joined ? name : '¡Bienvenido/a!' }}</h1>
      <p v-if="state && joined" class="meta">
        Escena {{ state.round }} de {{ state.totalRounds }} · ⏱ {{ state.timerDisplay }}
        <template v-if="myRank"> · Vas en el lugar <strong>#{{ myRank }}</strong></template>
      </p>
    </header>

    <form v-if="!joined" class="join" @submit.prevent="join">
      <label for="player-name">¿Cómo te llamas?</label>
      <input
        id="player-name"
        v-model="name"
        maxlength="24"
        autocomplete="name"
        placeholder="Tu nombre"
      />
      <button type="submit" class="btn btn-primary btn-big" :disabled="!name.trim()">
        ¡Entrar a jugar! 🎉
      </button>
    </form>

    <template v-else>
      <div v-if="state && (state.phase === 'playing' || state.phase === 'completed' || state.phase === 'revealed')" class="counter-card" aria-live="polite">
        <span class="counter">✓ {{ myCorrect }}/{{ state.total }}</span>
        <span class="counter-detail">
          {{ me?.score ?? 0 }} puntos
          <template v-if="me && me.roundScore > 0">· +{{ me.roundScore }} en esta escena</template>
        </span>
        <span class="bar">
          <span class="fill" :style="{ width: `${state.total ? (myCorrect / state.total) * 100 : 0}%` }" />
        </span>
      </div>

      <section v-if="state && state.phase === 'final'" class="game-over" aria-live="polite">
        <p class="game-over-title">🏁 ¡Juego terminado!</p>
        <p v-if="me" class="game-over-detail">
          <template v-if="myFinalRank">Terminaste en el lugar <strong>#{{ myFinalRank }}</strong> · </template>
          <strong>{{ me.score }} puntos</strong>
        </p>
        <p class="game-over-thanks">¡Gracias por jugar! Mira el podio en la pantalla grande. 🙌</p>
      </section>

      <p class="phase" :class="{ turn: canPlay }" aria-live="polite">{{ phaseText }}</p>
      <p v-if="notice" class="notice" role="alert">{{ notice }}</p>

      <PuzzleBoard
        v-if="state && me && (state.phase === 'playing' || state.phase === 'completed' || state.phase === 'revealed')"
        :image="scene.image"
        :pieces="me.pieces"
        :cols="state.cols"
        :rows="state.rows"
        :selected="selected"
        :peeking="false"
        :solved="me.finished"
        @tap="tapPiece"
        @swap="sendSwap"
      />

      <ul v-if="state && state.clues.length > 0 && state.phase === 'playing'" class="clues">
        <li v-for="clue in state.clues" :key="clue">💡 {{ clue }}</li>
      </ul>

      <section
        v-if="state && state.players.length > 0 && state.phase !== 'start'"
        class="standings"
        aria-label="Tabla de posiciones"
      >
        <h2>{{ state.phase === 'final' ? '🏆 Tabla final' : '📊 Tabla de posiciones' }}</h2>
        <Leaderboard
          :players="state.phase === 'final' ? finalRanked : rankedRound"
          :total="state.total"
          :highlight-id="playerId"
          :show-round-score="state.phase !== 'final'"
        />
      </section>

      <p v-if="state && state.phase === 'start'" class="lobby" aria-live="polite">
        <template v-if="state.mode === 'duel'">
          ⚔️ Duelistas: {{ state.players.length }} de 2
          <template v-if="state.players.length >= 2">
            · {{ state.players.map((p) => p.name).join(' contra ') }}
          </template>
        </template>
        <template v-else>
          👥 Ya entraron {{ state.players.length }}
          {{ state.players.length === 1 ? 'jugador' : 'jugadores' }}.
        </template>
      </p>

      <section
        v-if="state && state.mode === 'duel' && me"
        class="duel-actions"
        aria-label="Controles del duelo"
      >
        <button
          v-if="state.phase === 'start' && state.players.length >= 2"
          type="button"
          class="btn btn-primary btn-big"
          @click="duelAct('start-game')"
        >
          ⚔️ Empezar el duelo
        </button>
        <button
          v-if="state.phase === 'playing'"
          type="button"
          class="btn"
          :disabled="state.cluesShown >= state.totalClues"
          @click="duelAct('hint')"
        >
          💡 Pista ({{ state.cluesShown }}/{{ state.totalClues }})
        </button>
        <button
          v-if="state.phase === 'completed'"
          type="button"
          class="btn btn-primary btn-big"
          @click="duelAct('reveal')"
        >
          👁 Revelar respuesta
        </button>
        <button
          v-if="state.phase === 'revealed'"
          type="button"
          class="btn btn-primary btn-big"
          @click="duelAct('next')"
        >
          {{ state.round >= state.totalRounds ? '🏆 Ver podio final' : '➡ Siguiente escena' }}
        </button>
        <button
          v-if="state.phase === 'final' && state.players.length >= 2"
          type="button"
          class="btn btn-primary btn-big"
          @click="duelAct('start-game')"
        >
          🔁 Revancha
        </button>
        <button
          v-if="state.phase === 'playing' || state.phase === 'completed' || state.phase === 'revealed'"
          type="button"
          class="btn end-game"
          :class="{ confirming: confirmEndGame }"
          @click="duelEndGame"
          @blur="confirmEndGame = false"
        >
          {{ confirmEndGame ? '¿Seguro? Toca otra vez: termina para los dos' : '🏁 Terminar juego' }}
        </button>
      </section>
    </template>

    <div class="actions">
      <button v-if="status === 'error'" type="button" class="btn btn-primary" @click="connect">
        Reintentar conexión
      </button>
    </div>

    <footer>Sala {{ params.roomCode }} · Tu rompecabezas es solo tuyo: ¡a tu ritmo! 🧩</footer>
  </main>
</template>

<style scoped>
.player {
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
  color: var(--gold-light);
  overflow-wrap: anywhere;
}

.meta {
  margin: 0.3rem 0;
  font-weight: 700;
  color: var(--muted);
}

.join {
  display: grid;
  gap: 0.9rem;
  margin: 1.6rem auto;
  max-width: 380px;
  font-size: 1.2rem;
  font-weight: 800;
}

.join input {
  font: inherit;
  font-size: 1.35rem;
  font-weight: 700;
  text-align: center;
  color: var(--white);
  background: rgba(255, 255, 255, 0.08);
  border: 3px solid var(--gold);
  border-radius: 14px;
  padding: 0.8rem 1rem;
  width: 100%;
  box-sizing: border-box;
}

.counter-card {
  display: grid;
  gap: 0.3rem;
  margin: 1rem auto;
  padding: 0.9rem 1.1rem;
  border-radius: var(--radius);
  border: 3px solid var(--gold);
  background: rgba(245, 179, 1, 0.12);
}

.counter {
  font-size: clamp(2.2rem, 11vw, 3.4rem);
  font-weight: 900;
  line-height: 1;
  color: var(--gold-light);
  font-variant-numeric: tabular-nums;
}

.counter-detail {
  font-weight: 800;
  color: var(--muted);
}

.bar {
  display: block;
  height: 0.85rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}

.bar .fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--gold-dark), var(--gold), var(--gold-light));
  transition: width 0.3s ease;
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

.game-over {
  margin: 1.1rem auto;
  padding: 1.2rem 1.1rem;
  border-radius: var(--radius);
  border: 4px solid var(--gold);
  background: linear-gradient(180deg, rgba(245, 179, 1, 0.22), rgba(245, 179, 1, 0.08));
  animation: game-over-bounce 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

@keyframes game-over-bounce {
  0% { opacity: 0; transform: translateY(44px) scale(0.72); }
  60% { opacity: 1; transform: translateY(-10px) scale(1.04); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  .game-over { animation: none; }
}

.game-over-title {
  margin: 0;
  font-size: clamp(1.9rem, 9vw, 2.7rem);
  font-weight: 900;
  line-height: 1.1;
  color: var(--gold-light);
}

.game-over-detail {
  margin: 0.6rem 0 0;
  font-size: 1.25rem;
  font-weight: 800;
}

.game-over-thanks {
  margin: 0.45rem 0 0;
  font-weight: 700;
  color: var(--muted);
  line-height: 1.45;
}

.notice {
  color: #ffb3b3;
  font-weight: 800;
}

.player :deep(.board) {
  width: 100%;
  max-width: 560px;
}

.clues {
  list-style: none;
  margin: 1rem auto;
  padding: 0.9rem 1.1rem;
  text-align: left;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid var(--line);
  border-radius: var(--radius);
  font-weight: 600;
  line-height: 1.55;
  display: grid;
  gap: 0.4rem;
}

.standings {
  margin-top: 1.4rem;
  text-align: left;
}

.standings h2 {
  text-align: center;
  color: var(--gold-light);
  margin: 0 0 0.8rem;
}

.lobby {
  font-size: 1.2rem;
  font-weight: 800;
  color: #7ee2a0;
}

.duel-actions {
  display: grid;
  gap: 0.6rem;
  margin-top: 1.2rem;
}

.duel-actions .btn {
  width: 100%;
  min-height: 3.2rem;
  font-size: 1.1rem;
}

.duel-actions .end-game {
  border-color: #ff8a8a;
}

.duel-actions .end-game.confirming {
  background: rgba(220, 60, 60, 0.3);
  color: #ffd7d7;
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
