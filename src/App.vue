<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import AnswerPanel from './components/AnswerPanel.vue'
import FinalScreen from './components/FinalScreen.vue'
import GameTimer from './components/GameTimer.vue'
import PhoneController from './components/PhoneController.vue'
import PhoneQrPanel from './components/PhoneQrPanel.vue'
import PuzzleBoard from './components/PuzzleBoard.vue'
import Scoreboard from './components/Scoreboard.vue'
import StartScreen from './components/StartScreen.vue'
import { usePuzzle } from './composables/usePuzzle'
import { useRemoteHost } from './composables/useRemoteHost'
import {
  otherTeam,
  parseControllerParams,
  type ControllerMessage,
  type RemoteState,
} from './remote/protocol'
import { useTimer } from './composables/useTimer'
import { SCENES } from './data/scenes'
import {
  DIFFICULTIES,
  SCORE_POINTS,
  emptyAwards,
  type DifficultyId,
  type GamePhase,
  type RoundAwards,
  type ScoreCategory,
  type Team,
  type TeamId,
} from './types'

/**
 * App.vue es el orquestador: guarda el estado del juego y la máquina de fases
 * (start → playing → completed → revealed → final). Los componentes solo
 * dibujan y emiten eventos; la lógica del rompecabezas y del temporizador
 * vive en los composables.
 */

const ROUND_SECONDS = 180 // 3 minutos por escena

// Si la URL trae ?control=CODIGO&team=azul|dorado, este dispositivo es el
// teléfono de un equipo, no la pantalla principal.
const controllerParams = parseControllerParams(window.location.search)

const phase = ref<GamePhase>('start')
const roundIndex = ref(0)
const difficultyId = ref<DifficultyId>('normal')
const cluesShown = ref(0)
const peeking = ref(false)
const muted = ref(false)
// En una pantalla de 100" (1920×1080 o más) el modo grande arranca solo.
const bigScreen = ref(window.innerWidth >= 1600)
const awards = ref<RoundAwards>(emptyAwards())

const teams = ref<Team[]>([
  { id: 'azul', name: 'Equipo Azul', score: 0 },
  { id: 'dorado', name: 'Equipo Dorado', score: 0 },
])

const scene = computed(() => SCENES[roundIndex.value]!)
const isLastRound = computed(() => roundIndex.value === SCENES.length - 1)
const difficulty = computed(
  () => DIFFICULTIES.find((d) => d.id === difficultyId.value) ?? DIFFICULTIES[1]!,
)

const puzzle = usePuzzle(difficulty.value.cols, difficulty.value.rows)
const timer = useTimer(ROUND_SECONDS, beep)

// --- Control por teléfono: un dispositivo por equipo, por turnos -----------
const activeTeam = ref<TeamId>('azul')
const showQrPanel = ref(false)
const lastMove = ref('')
const remote = useRemoteHost(handleRemoteMessage)

function teamName(id: TeamId): string {
  return teams.value.find((t) => t.id === id)?.name ?? id
}

const remoteState = computed<RemoteState>(() => ({
  phase: phase.value,
  round: roundIndex.value + 1,
  totalRounds: SCENES.length,
  cols: puzzle.cols.value,
  rows: puzzle.rows.value,
  locked: puzzle.pieces.value.map((piece, pos) => piece === pos),
  correctCount: puzzle.correctCount.value,
  total: puzzle.total.value,
  activeTeam: activeTeam.value,
  teams: teams.value.map((t) => ({ ...t })),
  lastMove: lastMove.value,
}))

watch(remoteState, (state) => remote.broadcast(state), { immediate: true })

function doSwap(a: number, b: number, team: TeamId): boolean {
  if (phase.value !== 'playing') return false
  if (!puzzle.swap(a, b)) return false
  lastMove.value = `${teamName(team)} movió ${a + 1} ↔ ${b + 1}`
  if (remote.enabled.value && !puzzle.isComplete.value) {
    activeTeam.value = otherTeam(team)
  }
  return true
}

function handleRemoteMessage(message: ControllerMessage): void {
  if (message.type === 'hello') return
  if (phase.value !== 'playing') {
    remote.reject(message.team, 'Espera a que empiece la escena.')
    return
  }
  if (message.team !== activeTeam.value) {
    remote.reject(message.team, `Todavía no es tu turno: juega ${teamName(activeTeam.value)}.`)
    return
  }
  if (message.type === 'pass') {
    lastMove.value = `${teamName(message.team)} pasó el turno`
    activeTeam.value = otherTeam(message.team)
  } else if (!doSwap(message.a, message.b, message.team)) {
    remote.reject(message.team, 'Ese movimiento no se puede: una de las piezas ya está en su lugar.')
  }
}

/** Toque en la pantalla: cuenta como movimiento del equipo en turno. */
function onBoardTap(pos: number): void {
  if (puzzle.isLocked(pos)) return
  if (puzzle.selected.value === null || puzzle.selected.value === pos) {
    puzzle.tap(pos)
  } else {
    doSwap(puzzle.selected.value, pos, activeTeam.value)
  }
}

function onBoardSwap(a: number, b: number): void {
  doSwap(a, b, activeTeam.value)
}

async function togglePhones(): Promise<void> {
  if (!remote.enabled.value) {
    await remote.start()
    showQrPanel.value = true
  } else {
    showQrPanel.value = !showQrPanel.value
  }
}

// Al completarse el rompecabezas (armándolo o con "Completar"), se pasa a
// la fase de preguntas y el temporizador se detiene.
watch(puzzle.isComplete, (complete) => {
  if (complete && phase.value === 'playing') {
    timer.pause()
    phase.value = 'completed'
  }
})

function startGame(): void {
  teams.value.forEach((t) => {
    t.score = 0
    t.name = t.name.trim() || (t.id === 'azul' ? 'Equipo Azul' : 'Equipo Dorado')
  })
  roundIndex.value = 0
  beginRound()
}

function beginRound(): void {
  // El primer turno alterna por ronda para que sea justo.
  activeTeam.value = roundIndex.value % 2 === 0 ? 'azul' : 'dorado'
  lastMove.value = ''
  awards.value = emptyAwards()
  cluesShown.value = 0
  peeking.value = false
  puzzle.setSize(difficulty.value.cols, difficulty.value.rows)
  timer.reset(ROUND_SECONDS)
  phase.value = 'playing'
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
  phase.value = 'start'
  roundIndex.value = 0
  teams.value.forEach((t) => (t.score = 0))
  timer.reset(ROUND_SECONDS)
}

function toggleAward(teamId: TeamId, category: ScoreCategory): void {
  const team = teams.value.find((t) => t.id === teamId)!
  const active = awards.value[teamId][category]
  awards.value[teamId][category] = !active
  team.score += active ? -SCORE_POINTS[category] : SCORE_POINTS[category]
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
  <PhoneController v-if="controllerParams" :params="controllerParams" />

  <template v-else>
  <header class="topbar">
    <Scoreboard
      v-if="phase !== 'start'"
      :teams="teams"
      :round="roundIndex + 1"
      :total-rounds="SCENES.length"
    />
    <span v-else class="brand">Adivina la escena</span>

    <div class="top-actions">
      <button type="button" class="btn btn-ghost" @click="togglePhones">
        📱 Teléfonos{{ remote.enabled.value ? `: ${remote.roomCode.value}` : '' }}
      </button>
      <button type="button" class="btn btn-ghost" @click="bigScreen = !bigScreen">
        Pantalla grande: {{ bigScreen ? 'sí' : 'no' }}
      </button>
      <button type="button" class="btn btn-ghost" @click="toggleFullscreen">
        Pantalla completa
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
      :connected="remote.connected.value"
      :teams="teams"
      :error="remote.error.value"
      @close="showQrPanel = false"
    />

    <StartScreen
      v-if="phase === 'start'"
      v-model:azul-name="teams[0]!.name"
      v-model:dorado-name="teams[1]!.name"
      v-model:difficulty="difficultyId"
      @start="startGame"
    />

    <template v-else-if="phase !== 'final'">
     <div class="stage">
      <div class="round-head">
        <GameTimer
          :display="timer.display.value"
          :running="timer.running.value"
          :finished="timer.finished.value"
          :muted="muted"
          @toggle="timer.toggle"
          @reset="() => timer.reset(ROUND_SECONDS)"
          @toggle-mute="muted = !muted"
        />
        <p class="progress" aria-live="polite">
          Piezas correctas: {{ puzzle.correctCount.value }} de {{ puzzle.total.value }}
        </p>
      </div>

      <div
        class="progress-bar"
        role="progressbar"
        :aria-valuenow="puzzle.correctCount.value"
        :aria-valuemax="puzzle.total.value"
        aria-label="Progreso del rompecabezas"
      >
        <div
          class="fill"
          :style="{ width: `${(puzzle.correctCount.value / puzzle.total.value) * 100}%` }"
        />
      </div>

      <p v-if="remote.enabled.value && phase === 'playing'" class="turn-banner" aria-live="polite">
        Turno de <strong :class="activeTeam">{{ teamName(activeTeam) }}</strong>
        <span class="turn-dots">
          <span :class="{ on: remote.connected.value.azul }">● {{ teamName('azul') }}</span>
          <span :class="{ on: remote.connected.value.dorado }">● {{ teamName('dorado') }}</span>
        </span>
        <button type="button" class="btn btn-ghost" @click="activeTeam = otherTeam(activeTeam)">
          Pasar turno
        </button>
      </p>

      <PuzzleBoard
        :image="scene.image"
        :pieces="puzzle.pieces.value"
        :cols="puzzle.cols.value"
        :rows="puzzle.rows.value"
        :selected="puzzle.selected.value"
        :peeking="peeking"
        :solved="phase === 'completed' || phase === 'revealed'"
        :show-numbers="remote.enabled.value"
        @tap="onBoardTap"
        @swap="onBoardSwap"
      />

      <template v-if="phase === 'playing'">
        <div class="controls">
          <button type="button" class="btn" @click="puzzle.shuffle">Mezclar de nuevo</button>
          <button
            type="button"
            class="btn"
            :disabled="cluesShown >= scene.clues.length"
            @click="showHint"
          >
            Pista ({{ cluesShown }}/{{ scene.clues.length }})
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
          <button type="button" class="btn" @click="puzzle.solve">Completar</button>
        </div>

        <ul v-if="cluesShown > 0" class="clues" aria-live="polite">
          <li v-for="clue in scene.clues.slice(0, cluesShown)" :key="clue">{{ clue }}</li>
        </ul>
      </template>

      <AnswerPanel
        v-else
        :scene="scene"
        :revealed="phase === 'revealed'"
        :teams="teams"
        :awards="awards"
        :is-last-round="isLastRound"
        @reveal="phase = 'revealed'"
        @toggle-award="toggleAward"
        @next="nextRound"
      />
     </div>
    </template>

    <FinalScreen v-else :teams="teams" @restart="restart" />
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

.layout {
  padding: clamp(0.8rem, 2.5vw, 1.6rem);
}

.round-head {
  max-width: 980px;
  margin: 0 auto 0.6rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem 1.2rem;
}

.progress {
  margin: 0;
  font-size: clamp(1.05rem, 2.6vw, 1.35rem);
  font-weight: 800;
  color: var(--gold-light);
}

.progress-bar {
  max-width: 980px;
  height: 12px;
  margin: 0 auto 0.9rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}

.progress-bar .fill {
  height: 100%;
  background: linear-gradient(90deg, var(--gold-dark), var(--gold), var(--gold-light));
  border-radius: 999px;
  transition: width 0.25s ease;
}

.turn-banner {
  max-width: 980px;
  margin: 0 auto 0.8rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 1rem;
  font-size: clamp(1.1rem, 2.8vw, 1.4rem);
  font-weight: 800;
}

.turn-banner strong.azul {
  color: #7db4ff;
}

.turn-banner strong.dorado {
  color: var(--gold-light);
}

.turn-dots {
  display: inline-flex;
  gap: 0.9rem;
  font-size: 0.95rem;
  color: var(--muted);
}

.turn-dots .on {
  color: #7ee2a0;
}

.controls {
  max-width: 980px;
  margin: 1rem auto 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  justify-content: center;
}

.clues {
  max-width: 720px;
  margin: 1rem auto 0;
  padding: 1rem 1.4rem 1rem 2.4rem;
  background: rgba(255, 255, 255, 0.06);
  border: 2px solid var(--line);
  border-radius: var(--radius);
  font-size: clamp(1.05rem, 2.6vw, 1.3rem);
  line-height: 1.6;
  font-weight: 600;
}
</style>

<style scoped>
/* --- Pantalla de 100" (16:9, 1920×1080 en adelante) -----------------------
   Tablero a la izquierda ocupando casi todo el alto, controles en una
   columna derecha. Todo cabe sin scroll y se lee desde el fondo del salón. */
@media (min-width: 1100px) and (orientation: landscape) {
  .layout {
    padding: 0.9rem 1.4rem 1.1rem;
  }

  .stage {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(340px, 24vw, 460px);
    grid-template-rows: auto auto auto minmax(0, 1fr);
    column-gap: 1.4rem;
    align-items: start;
    max-width: 2400px;
    margin-inline: auto;
  }

  .turn-banner {
    grid-column: 1;
    grid-row: 1;
    margin-bottom: 0.55rem;
  }

  .stage :deep(.board) {
    grid-column: 1;
    grid-row: 2 / span 3;
    width: min(100%, calc((100dvh - 215px) * 4 / 3));
    max-width: none;
  }

  .round-head {
    grid-column: 2;
    grid-row: 1;
    max-width: none;
    margin: 0 0 0.6rem;
    flex-direction: column;
    align-items: stretch;
    text-align: center;
  }

  .progress-bar {
    grid-column: 2;
    grid-row: 2;
    max-width: none;
    margin-bottom: 0.9rem;
  }

  .controls,
  .clues {
    grid-column: 2;
    grid-row: 3;
    max-width: none;
    margin-top: 0;
  }

  .controls {
    flex-direction: column;
    align-items: stretch;
  }

  .controls .btn {
    width: 100%;
  }

  .clues {
    grid-row: 4;
    margin-top: 0.9rem;
  }

  .stage :deep(.panel) {
    grid-column: 2;
    grid-row: 3;
    max-width: none;
    margin-top: 0;
    max-height: calc(100dvh - 330px);
    overflow-y: auto;
  }
}
</style>
