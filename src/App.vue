<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import AdminController from './components/AdminController.vue'
import FinalScreen from './components/FinalScreen.vue'
import GameTimer from './components/GameTimer.vue'
import Leaderboard from './components/Leaderboard.vue'
import PhoneController from './components/PhoneController.vue'
import PhoneQrPanel from './components/PhoneQrPanel.vue'
import PuzzleBoard from './components/PuzzleBoard.vue'
import Scoreboard from './components/Scoreboard.vue'
import StartScreen from './components/StartScreen.vue'
import { SCENES } from './data/scenes'
import {
  POINTS_PER_PIECE,
  correctCountOf,
  finishBonus,
  rankRound,
  shuffledPieces,
} from './game/players'
import {
  parseControllerParams,
  type ControllerMessage,
  type RemoteState,
} from './remote/protocol'
import { useRemoteHost } from './composables/useRemoteHost'
import { useTimer } from './composables/useTimer'
import {
  DIFFICULTIES,
  type DifficultyId,
  type GameMode,
  type GamePhase,
  type PlayerState,
} from './types'

/**
 * App.vue es el orquestador del modo individual (estilo Kahoot):
 * la pantalla grande muestra el QR de entrada, la tabla de posiciones
 * en vivo y los controles del líder; cada teléfono es un jugador con
 * su propio rompecabezas. Fases: start → playing → completed →
 * revealed → final.
 */

const ROUND_SECONDS = 180 // 3 minutos por escena

// ?join=CODIGO = teléfono de un jugador; ?control=...&team=admin =
// enlace viejo del facilitador (desactivado, solo muestra un aviso).
const controllerParams = parseControllerParams(window.location.search)

const phase = ref<GamePhase>('start')
/** group: el facilitador corre el juego. duel: 1 contra 1, sin facilitador. */
const mode = ref<GameMode>('group')
const roundIndex = ref(0)
const difficultyId = ref<DifficultyId>('normal')
const cluesShown = ref(0)
const peeking = ref(false)
const muted = ref(false)
// En TV/proyector (horizontal, 1100px+) el modo grande arranca solo.
const bigScreen = ref(window.innerWidth >= 1100 && window.innerWidth > window.innerHeight)

const players = ref<PlayerState[]>([])
/** Modal grande de respuesta: salta al revelar, se cierra con Cerrar. */
const showRevealModal = ref(false)
/** Confirmación en dos toques para Terminar juego (evita tocarlo sin querer). */
const confirmEndGame = ref(false)
const winnerId = ref<string | null>(null)
const lastMove = ref('')

const scene = computed(() => SCENES[roundIndex.value]!)
const isLastRound = computed(() => roundIndex.value === SCENES.length - 1)
const difficulty = computed(
  () => DIFFICULTIES.find((d) => d.id === difficultyId.value) ?? DIFFICULTIES[1]!,
)
const total = computed(() => difficulty.value.cols * difficulty.value.rows)
const ranked = computed(() => rankRound(players.value))
const leader = computed<PlayerState | null>(() => ranked.value[0] ?? null)
const winner = computed(
  () => players.value.find((p) => p.id === winnerId.value) ?? null,
)

const timer = useTimer(ROUND_SECONDS, onTimeUp)

// --- Sala de jugadores (QR + relay) -----------------------------------------

const showQrPanel = ref(false)
const remote = useRemoteHost(handleRemoteMessage)

const remoteState = computed<RemoteState>(() => ({
  mode: mode.value,
  phase: phase.value,
  round: roundIndex.value + 1,
  totalRounds: SCENES.length,
  cols: difficulty.value.cols,
  rows: difficulty.value.rows,
  total: total.value,
  sceneIndex: roundIndex.value,
  players: players.value.map((p) => ({ ...p, pieces: [...p.pieces] })),
  winnerId: winnerId.value,
  lastMove: lastMove.value,
  timerDisplay: timer.display.value,
  timerRunning: timer.running.value,
  cluesShown: cluesShown.value,
  totalClues: scene.value.clues.length,
  clues: scene.value.clues.slice(0, cluesShown.value),
  // La respuesta solo viaja a los teléfonos después de revelar.
  sceneInfo:
    phase.value === 'revealed' || phase.value === 'final'
      ? {
          title: scene.value.title,
          reference: scene.value.reference,
          characters: scene.value.characters,
          message: scene.value.message,
        }
      : null,
}))

// El facilitador recibe el mismo estado pero siempre con la respuesta;
// el relay entrega ese mensaje solo a su teléfono.
const adminState = computed<RemoteState>(() => ({
  ...remoteState.value,
  sceneInfo: {
    title: scene.value.title,
    reference: scene.value.reference,
    characters: scene.value.characters,
    message: scene.value.message,
  },
}))

watch(
  [remoteState, adminState],
  ([state, admin]) => remote.broadcast(state, admin),
  { immediate: true },
)

async function togglePhones(): Promise<void> {
  if (!remote.enabled.value) {
    await remote.start()
    showQrPanel.value = true
  } else {
    showQrPanel.value = !showQrPanel.value
  }
  if (showQrPanel.value) {
    requestAnimationFrame(() => window.scrollTo({ top: 0 }))
  }
}

function freshPlayer(id: string, name: string): PlayerState {
  return {
    id,
    name,
    pieces: shuffledPieces(total.value),
    correctCount: 0,
    score: 0,
    roundScore: 0,
    totalCorrect: 0,
    finished: false,
    finishOrder: null,
  }
}

function handleJoin(playerId: string, rawName: string): void {
  const name = rawName.trim().slice(0, 24) || 'Jugador'
  const existing = players.value.find((p) => p.id === playerId)
  if (existing) {
    // Reconexión: mismo jugador, conserva tablero y puntos.
    existing.name = name
    if (existing.pieces.length !== total.value) {
      existing.pieces = shuffledPieces(total.value)
      existing.correctCount = 0
      existing.finished = false
      existing.finishOrder = null
    }
    return
  }
  if (phase.value === 'final') {
    remote.reject(playerId, '🏁 El juego ya terminó. ¡Gracias por llegar!')
    return
  }
  if (mode.value === 'duel' && players.value.length >= 2) {
    remote.reject(playerId, '⚔️ Duelo 1 contra 1: ya hay dos duelistas en la sala.')
    return
  }
  // Entrar a mitad de ronda también vale: mezcla fresca y a jugar.
  players.value = [...players.value, freshPlayer(playerId, name)]
  lastMove.value = `🎉 ${name} entró al juego`
}

function handleSwap(playerId: string, a: number, b: number): void {
  const player = players.value.find((p) => p.id === playerId)
  if (!player) return
  if (phase.value !== 'playing') {
    remote.reject(playerId, 'Espera a que empiece la escena.')
    return
  }
  if (player.finished) {
    remote.reject(playerId, 'Ya completaste tu rompecabezas. ¡Bien hecho! 🏁')
    return
  }
  const inRange = (pos: number) => Number.isInteger(pos) && pos >= 0 && pos < total.value
  if (!inRange(a) || !inRange(b) || a === b) return
  if (player.pieces[a] === a || player.pieces[b] === b) {
    remote.reject(playerId, 'Esa pieza ya está en su lugar ✓')
    return
  }

  const before = player.correctCount
  const next = [...player.pieces]
  ;[next[a], next[b]] = [next[b]!, next[a]!]
  player.pieces = next
  player.correctCount = correctCountOf(next)

  const gained = player.correctCount - before
  if (gained > 0) {
    const points = gained * POINTS_PER_PIECE
    player.score += points
    player.roundScore += points
    player.totalCorrect += gained
    lastMove.value = `${player.name}: ✓ ${player.correctCount}/${total.value} · +${points} pts`
  }

  if (player.correctCount === total.value && !player.finished) {
    player.finished = true
    player.finishOrder =
      players.value.filter((p) => p.finished).length // ya incluye a este jugador
    const bonus = finishBonus(timer.remaining.value)
    player.score += bonus
    player.roundScore += bonus
    lastMove.value = `🏁 ¡${player.name} completó su rompecabezas! Bono +${bonus} pts`
    if (players.value.every((p) => p.finished)) finishRound()
  }
}

function handleRemoteMessage(message: ControllerMessage): void {
  if (message.type === 'join') {
    handleJoin(message.playerId, message.name)
  } else if (message.type === 'swap') {
    handleSwap(message.playerId, message.a, message.b)
  } else if (message.type === 'admin') {
    handleAdminAction(message.action)
  } else if (message.type === 'player-action') {
    handlePlayerAction(message.playerId, message.action)
  }
  // award de enlaces viejos de equipo: ignorado.
}

/** Duelo 1 contra 1: cualquiera de los dos corre el juego desde su teléfono. */
function handlePlayerAction(playerId: string, action: string): void {
  if (mode.value !== 'duel') return
  if (!players.value.some((p) => p.id === playerId)) return
  switch (action) {
    case 'start-game':
      if ((phase.value === 'start' || phase.value === 'final') && players.value.length === 2) {
        startGame()
      }
      break
    case 'hint':
      if (phase.value === 'playing') showHint()
      break
    case 'reveal':
      if (phase.value === 'completed') phase.value = 'revealed'
      break
    case 'next':
      if (phase.value === 'revealed') nextRound()
      break
    case 'end-game':
      endGame()
      break
  }
}

/** El facilitador corre el juego desde su teléfono (validado por fase). */
function handleAdminAction(action: string): void {
  switch (action) {
    case 'start-game':
      if (phase.value === 'start' || phase.value === 'final') startGame()
      break
    case 'timer-toggle':
      if (phase.value === 'playing') timer.toggle()
      break
    case 'timer-reset':
      if (phase.value === 'playing') timer.reset(ROUND_SECONDS)
      break
    case 'hint':
      if (phase.value === 'playing') showHint()
      break
    case 'end-round':
      if (phase.value === 'playing') finishRound()
      break
    case 'end-game':
      endGame()
      break
    case 'reveal':
      if (phase.value === 'completed') phase.value = 'revealed'
      break
    case 'next':
      if (phase.value === 'revealed') nextRound()
      break
    case 'restart':
      restart()
      break
  }
}

// --- Flujo del juego ----------------------------------------------------------

function finishRound(): void {
  if (phase.value !== 'playing') return
  timer.pause()
  const top = ranked.value[0]
  winnerId.value = top && top.correctCount > 0 ? top.id : null
  phase.value = 'completed'
  lastMove.value = winner.value
    ? `🏆 ${winner.value.name} ganó la escena con ✓ ${winner.value.correctCount}/${total.value}`
    : '⏰ Se acabó el tiempo'
}

function onTimeUp(): void {
  beep()
  finishRound()
}

function startGame(): void {
  players.value.forEach((p) => {
    p.score = 0
    p.totalCorrect = 0
  })
  roundIndex.value = 0
  beginRound()
  // Al arrancar, el panel QR se cierra solo: la pantalla queda en el juego.
  showQrPanel.value = false
}

function beginRound(): void {
  winnerId.value = null
  lastMove.value = ''
  cluesShown.value = 0
  peeking.value = false
  players.value.forEach((p) => {
    p.pieces = shuffledPieces(total.value)
    p.correctCount = 0
    p.roundScore = 0
    p.finished = false
    p.finishOrder = null
  })
  timer.reset(ROUND_SECONDS)
  phase.value = 'playing'
  if (mode.value === 'duel') timer.start()
  requestAnimationFrame(() => window.scrollTo({ top: 0 }))
}

/** Termina el juego completo ya: podio en pantalla y aviso en cada teléfono. */
function endGame(): void {
  if (phase.value === 'start' || phase.value === 'final') return
  timer.pause()
  showQrPanel.value = false
  showRevealModal.value = false
  lastMove.value = '🏁 Juego terminado'
  confirmEndGame.value = false
  phase.value = 'final'
  requestAnimationFrame(() => window.scrollTo({ top: 0 }))
}

function nextRound(): void {
  if (isLastRound.value) {
    phase.value = 'final'
  } else {
    roundIndex.value += 1
    beginRound()
  }
}

function restart(): void {
  confirmEndGame.value = false
  phase.value = 'start'
  roundIndex.value = 0
  winnerId.value = null
  lastMove.value = ''
  cluesShown.value = 0
  players.value.forEach((p) => {
    p.score = 0
    p.totalCorrect = 0
    p.roundScore = 0
    p.correctCount = 0
    p.finished = false
    p.finishOrder = null
    p.pieces = shuffledPieces(total.value)
  })
  timer.reset(ROUND_SECONDS)
}

function showHint(): void {
  if (cluesShown.value < scene.value.clues.length) cluesShown.value += 1
}

// --- Pantalla completa y modo grande ----------------------------------------
function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => undefined)
  } else {
    void document.documentElement.requestFullscreen().catch(() => undefined)
  }
}

watch(phase, (now) => {
  if (now === 'revealed') showRevealModal.value = true
  if (now === 'playing' || now === 'start' || now === 'final') {
    showRevealModal.value = false
  }
})

watch(bigScreen, (big) => {
  document.documentElement.classList.toggle('big', big)
})

// --- Beep al terminar el tiempo (WebAudio, sin archivos) --------------------
function beep(): void {
  if (muted.value) return
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.7)
    osc.onended = () => void ctx.close()
  } catch {
    // Sin audio disponible: el estado visual de "¡Tiempo!" sigue funcionando.
  }
}

// --- Atajos de teclado: Espacio = temporizador, R = revelar, N = siguiente --
function onKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
  if (event.code === 'Space') {
    event.preventDefault()
    if (phase.value === 'playing') timer.toggle()
  } else if (event.key === 'r' || event.key === 'R') {
    if (phase.value === 'completed') phase.value = 'revealed'
  } else if (event.key === 'n' || event.key === 'N') {
    if (phase.value === 'revealed') nextRound()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <AdminController v-if="controllerParams?.role === 'admin'" :params="controllerParams" />
  <PhoneController v-else-if="controllerParams" :params="controllerParams" />

  <template v-else>
    <header class="topbar">
      <Scoreboard
        v-if="phase !== 'start'"
        :players="players"
        :round="roundIndex + 1"
        :total-rounds="SCENES.length"
      />
      <span v-else class="brand">Adivina la escena</span>

      <div class="top-actions">
        <button type="button" class="btn btn-ghost" @click="togglePhones">
          📱 QR para entrar{{ remote.enabled.value ? `: ${remote.roomCode.value}` : '' }}
        </button>
        <button type="button" class="btn btn-ghost" @click="bigScreen = !bigScreen">
          Pantalla grande: {{ bigScreen ? 'sí' : 'no' }}
        </button>
        <button type="button" class="btn btn-ghost" @click="toggleFullscreen">
          Pantalla completa
        </button>
        <button
          v-if="phase === 'playing' || phase === 'completed' || phase === 'revealed'"
          type="button"
          class="btn btn-ghost end-game"
          :class="{ confirming: confirmEndGame }"
          @click="confirmEndGame ? endGame() : (confirmEndGame = true)"
          @blur="confirmEndGame = false"
        >
          {{ confirmEndGame ? '¿Seguro? Toca otra vez para terminar' : '🏁 Terminar juego' }}
        </button>
        <button
          v-if="phase !== 'start'"
          type="button"
          class="btn btn-ghost reset"
          title="Volver al inicio"
          @click="restart"
        >
          Reiniciar juego
        </button>
      </div>
    </header>

    <main class="layout">
      <PhoneQrPanel
        v-if="remote.enabled.value && showQrPanel"
        :room-code="remote.roomCode.value"
        :players="players"
        :connected-players="remote.connectedPlayers.value"
        :admin-connected="remote.adminConnected.value"
        :duel="mode === 'duel'"
        :error="remote.error.value"
        @close="showQrPanel = false"
      />

      <StartScreen
        v-if="phase === 'start'"
        v-model:difficulty="difficultyId"
        v-model:mode="mode"
        :phones-on="remote.enabled.value"
        :player-count="players.length"
        :admin-connected="remote.adminConnected.value"
        @toggle-phones="togglePhones"
      />

      <template v-else-if="phase !== 'final'">
        <div class="stage">
          <p v-if="phase === 'playing'" class="banner" aria-live="polite">
            {{ mode === 'duel' ? '⚔️ ¡Duelo 1 contra 1! Cada quien arma el suyo en su teléfono' : '🏁 ¡Cada quien arma su rompecabezas en su teléfono!' }}
            <span v-if="lastMove" class="last-move">{{ lastMove }}</span>
          </p>
          <p v-else class="banner" aria-live="polite">
            <template v-if="winner">
              🏆 <strong>{{ winner.name }}</strong> ganó la escena:
              ✓ {{ winner.correctCount }}/{{ total }} · {{ winner.score }} pts
            </template>
            <template v-else>⏰ Se acabó el tiempo</template>
          </p>

          <section class="standings" aria-label="Tabla de posiciones en vivo">
            <h2>📊 Tabla de posiciones</h2>
            <Leaderboard :players="ranked" :total="total" show-round-score />
          </section>

          <aside class="rail">
            <GameTimer
              :display="timer.display.value"
              :running="timer.running.value"
              :finished="timer.finished.value"
              :muted="muted"
              @toggle="timer.toggle"
              @reset="() => timer.reset(ROUND_SECONDS)"
              @toggle-mute="muted = !muted"
            />

            <figure class="preview">
              <PuzzleBoard
                v-if="leader"
                :image="scene.image"
                :pieces="leader.pieces"
                :cols="difficulty.cols"
                :rows="difficulty.rows"
                :selected="null"
                :peeking="peeking || phase === 'revealed'"
                :solved="leader.finished"
              />
              <div v-else class="preview-empty" aria-hidden="true">🧩</div>
              <figcaption>
                <template v-if="phase === 'revealed'">
                  {{ scene.title }} — {{ scene.reference }}
                </template>
                <template v-else-if="leader">
                  Así va {{ leader.name }} 👀
                </template>
                <template v-else>La escena se va armando en cada teléfono</template>
              </figcaption>
            </figure>

            <div v-if="phase === 'playing'" class="controls">
              <button
                type="button"
                class="btn"
                :disabled="cluesShown >= scene.clues.length"
                @click="showHint"
              >
                💡 Pista ({{ cluesShown }}/{{ scene.clues.length }})
              </button>
              <button
                type="button"
                class="btn"
                @pointerdown="peeking = true"
                @pointerup="peeking = false"
                @pointerleave="peeking = false"
                @pointercancel="peeking = false"
              >
                Mantén para ver la imagen
              </button>
              <button type="button" class="btn btn-primary" @click="finishRound">
                ⏹ Terminar ronda
              </button>
            </div>

            <ul v-if="cluesShown > 0 && phase === 'playing'" class="clues" aria-live="polite">
              <li v-for="clue in scene.clues.slice(0, cluesShown)" :key="clue">{{ clue }}</li>
            </ul>

            <section v-if="phase === 'completed'" class="reveal-card">
              <h3>🤔 ¿Qué escena es?</h3>
              <p>¿Quiénes aparecen? ¿Qué nos enseña? ¡A responder en voz alta!</p>
              <button type="button" class="btn btn-primary btn-big" @click="phase = 'revealed'">
                👁 Revelar respuesta
              </button>
            </section>

            <section v-else-if="phase === 'revealed'" class="reveal-card">
              <h3>{{ scene.title }}</h3>
              <p class="reference">{{ scene.reference }}</p>
              <p><strong>Personajes:</strong> {{ scene.characters }}</p>
              <p><strong>Mensaje:</strong> {{ scene.message }}</p>
              <button type="button" class="btn btn-primary btn-big" @click="nextRound">
                {{ isLastRound ? '🏆 Ver podio final' : '➡ Siguiente escena' }}
              </button>
            </section>
          </aside>
        </div>
      </template>

      <FinalScreen v-else :players="players" :total="total" @restart="restart" />

      <div
        v-if="showRevealModal && phase === 'revealed'"
        class="reveal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="`Respuesta: ${scene.title}`"
        @click.self="showRevealModal = false"
      >
        <div class="reveal-modal">
          <p class="reveal-kicker">👁 La escena era…</p>
          <img class="reveal-image" :src="scene.image" :alt="scene.title" />
          <h2 class="reveal-title">{{ scene.title }}</h2>
          <p class="reveal-reference">{{ scene.reference }}</p>
          <p class="reveal-line"><strong>Personajes:</strong> {{ scene.characters }}</p>
          <p class="reveal-line reveal-message"><strong>Mensaje:</strong> {{ scene.message }}</p>
          <div class="reveal-actions">
            <button type="button" class="btn btn-primary btn-big" @click="nextRound">
              {{ isLastRound ? '🏆 Ver podio final' : '➡ Siguiente escena' }}
            </button>
            <button type="button" class="btn btn-big" @click="showRevealModal = false">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </main>
  </template>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem 1rem;
  padding: 0.6rem clamp(0.8rem, 2.5vw, 1.6rem);
  background: rgba(5, 15, 38, 0.94);
  border-bottom: 3px solid var(--gold);
  backdrop-filter: blur(8px);
}

.brand {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--gold-light);
}

.top-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.reset {
  opacity: 0.75;
}

.end-game.confirming {
  border-color: #ff8a8a;
  background: rgba(220, 60, 60, 0.25);
  color: #ffd7d7;
}

.layout {
  padding: clamp(0.8rem, 2.5vw, 1.6rem);
}

.stage {
  display: grid;
  gap: 1rem;
  max-width: 1500px;
  margin-inline: auto;
}

.banner {
  margin: 0;
  text-align: center;
  font-size: clamp(1.2rem, 3vw, 1.7rem);
  font-weight: 900;
  color: var(--gold-light);
}

.banner .last-move {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.78em;
  color: #7ee2a0;
}

.standings h2 {
  margin: 0 0 0.7rem;
  color: var(--gold-light);
  font-size: clamp(1.4rem, 3.4vh, 2rem);
}

.rail {
  display: grid;
  gap: 0.9rem;
  align-content: start;
  justify-items: center;
}

.preview {
  margin: 0;
  width: 100%;
  max-width: 460px;
  text-align: center;
}

.preview :deep(.board) {
  width: 100%;
  max-width: none;
  pointer-events: none;
}

.preview-empty {
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  font-size: 5rem;
  border: 3px dashed var(--line);
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.04);
}

.preview figcaption {
  margin-top: 0.5rem;
  font-weight: 800;
  color: var(--muted);
  font-size: 1.1rem;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  justify-content: center;
  width: 100%;
}

.clues {
  margin: 0;
  padding: 1rem 1.4rem 1rem 2.4rem;
  width: 100%;
  box-sizing: border-box;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid var(--line);
  border-radius: var(--radius);
  font-size: clamp(1.05rem, 2.6vw, 1.3rem);
  line-height: 1.6;
  font-weight: 600;
}

.reveal-card {
  width: 100%;
  box-sizing: border-box;
  text-align: center;
  padding: 1.1rem 1.3rem;
  border-radius: var(--radius);
  border: 3px solid var(--gold);
  background: rgba(245, 179, 1, 0.1);
  font-size: clamp(1.05rem, 2.6vw, 1.3rem);
  line-height: 1.55;
}

.reveal-card h3 {
  margin: 0 0 0.4rem;
  color: var(--gold-light);
  font-size: clamp(1.4rem, 3.4vh, 2rem);
}

.reveal-card .reference {
  margin: 0 0 0.6rem;
  font-weight: 900;
  color: var(--muted);
}

/* --- Modal de respuesta: salta al centro, legible desde el fondo --- */
.reveal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: clamp(0.8rem, 3vh, 2rem);
  background: rgba(3, 8, 24, 0.82);
  backdrop-filter: blur(4px);
}

.reveal-modal {
  width: min(1100px, 96vw);
  max-height: 94dvh;
  overflow-y: auto;
  text-align: center;
  padding: clamp(1rem, 3vh, 2rem) clamp(1.2rem, 4vw, 3rem);
  border-radius: calc(var(--radius) + 10px);
  border: 4px solid var(--gold);
  background: linear-gradient(180deg, var(--navy-700), var(--navy-900));
  box-shadow: 0 30px 90px rgba(0, 0, 0, 0.7);
  animation: reveal-bounce 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

@keyframes reveal-bounce {
  0% {
    opacity: 0;
    transform: translateY(60px) scale(0.7);
  }
  60% {
    opacity: 1;
    transform: translateY(-14px) scale(1.04);
  }
  80% {
    transform: translateY(6px) scale(0.99);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (max-width: 700px) {
  .reveal-image {
    max-height: 24dvh;
  }
  .reveal-modal {
    padding: 1rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .reveal-modal {
    animation: none;
  }
}

.reveal-kicker {
  margin: 0 0 0.6rem;
  font-size: clamp(1.1rem, 3vh, 1.6rem);
  font-weight: 900;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}

.reveal-image {
  width: min(640px, 88vw);
  max-height: 25dvh;
  object-fit: cover;
  border-radius: var(--radius);
  border: 3px solid var(--gold);
  box-shadow: 0 16px 44px rgba(0, 0, 0, 0.55);
}

.reveal-title {
  margin: 0.7rem 0 0.2rem;
  font-size: clamp(1.9rem, min(7.5vh, 11vw), 4.6rem);
  line-height: 1.05;
  color: var(--gold-light);
}

.reveal-reference {
  margin: 0 0 1rem;
  font-size: clamp(1.25rem, min(4.6vh, 7vw), 2.6rem);
  font-weight: 900;
  color: #7db4ff;
}

.reveal-line {
  margin: 0.45rem auto;
  max-width: 900px;
  font-size: clamp(1.05rem, min(4vh, 5.5vw), 2.2rem);
  line-height: 1.45;
  font-weight: 700;
}

.reveal-line strong {
  color: var(--gold-light);
}

.reveal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  justify-content: center;
  margin-top: 1.4rem;
}

.reveal-actions .btn-big {
  font-size: clamp(1.2rem, 3.4vh, 1.7rem);
  padding: 0.85rem 2.2rem;
  min-height: 3.8rem;
}

/* --- Pantalla de 100" (16:9): tabla grande a la izquierda, controles y
   vista del líder en columna derecha. Sin scroll del escenario. --- */
@media (min-width: 1100px) and (orientation: landscape) {
  .layout {
    padding: 0.9rem 1.4rem 1.1rem;
  }

  .stage {
    grid-template-columns: minmax(0, 1fr) clamp(340px, 24vw, 460px);
    grid-template-rows: auto minmax(0, 1fr);
    column-gap: 1.6rem;
    max-width: 2400px;
    height: calc(100dvh - 150px);
  }

  .banner {
    grid-column: 1 / -1;
  }

  .standings {
    min-height: 0;
    overflow-y: auto;
    padding-right: 0.4rem;
  }

  .rail {
    min-height: 0;
    overflow-y: auto;
    justify-items: stretch;
  }

  .rail :deep(.timer) {
    justify-content: center;
  }

  .controls {
    flex-direction: column;
    align-items: stretch;
  }

  .controls .btn {
    width: 100%;
  }
}
</style>
