<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import AnswerPanel from './components/AnswerPanel.vue'
import FinalScreen from './components/FinalScreen.vue'
import GameTimer from './components/GameTimer.vue'
import AdminController from './components/AdminController.vue'
import PhoneController from './components/PhoneController.vue'
import PhoneQrPanel from './components/PhoneQrPanel.vue'
import PuzzleBoard from './components/PuzzleBoard.vue'
import Scoreboard from './components/Scoreboard.vue'
import StartScreen from './components/StartScreen.vue'
import { usePuzzle } from './composables/usePuzzle'
import { useRemoteHost } from './composables/useRemoteHost'
import {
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
// En TV/proyector (horizontal, 1100px+) el modo grande arranca solo.
const bigScreen = ref(window.innerWidth >= 1100 && window.innerWidth > window.innerHeight)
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

// Modo carrera: UN solo rompecabezas grande en la pantalla. Los teléfonos
// muestran los números; ambos equipos juegan a la vez dentro de los
// 3 minutos y gana quien más piezas correctas coloque (marcadas ✓ con el
// color de su equipo en la pantalla y en su teléfono).
const puzzle = usePuzzle(difficulty.value.cols, difficulty.value.rows)
/** Quién colocó cada pieza correcta: un equipo, la pantalla, o nadie aún. */
const lockedBy = ref<(TeamId | 'screen' | null)[]>([])
const teamCorrect = computed<Record<TeamId, number>>(() => ({
  azul: lockedBy.value.filter((by) => by === 'azul').length,
  dorado: lockedBy.value.filter((by) => by === 'dorado').length,
}))

function resetLockedBy(): void {
  lockedBy.value = puzzle.pieces.value.map((piece, pos) =>
    piece === pos ? 'screen' : null,
  )
}
resetLockedBy()

function leaderWinner(): TeamId | null {
  const { azul, dorado } = teamCorrect.value
  return azul === dorado ? null : azul > dorado ? 'azul' : 'dorado'
}
const winner = ref<TeamId | null>(null)
/** Si falta un teléfono, la computadora juega como ese equipo. */
const screenTeam = ref<TeamId | null>(null)
const timer = useTimer(ROUND_SECONDS, onTimeUp)

// --- Control por teléfono: un dispositivo por equipo + facilitador --------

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
  total: puzzle.total.value,
  board: {
    locked: puzzle.pieces.value.map((piece, pos) => piece === pos),
    lockedBy: [...lockedBy.value],
    correctCount: puzzle.correctCount.value,
    correctCounts: { ...teamCorrect.value },
  },
  winner: winner.value,
  teams: teams.value.map((t) => ({ ...t })),
  lastMove: lastMove.value,
  timerDisplay: timer.display.value,
  timerRunning: timer.running.value,
  cluesShown: cluesShown.value,
  totalClues: scene.value.clues.length,
  awards: JSON.parse(JSON.stringify(awards.value)) as RoundAwards,
  sceneInfo: {
    title: scene.value.title,
    reference: scene.value.reference,
    characters: scene.value.characters,
    message: scene.value.message,
  },
}))

watch(remoteState, (state) => remote.broadcast(state), { immediate: true })

function doSwap(a: number, b: number, team: TeamId | 'screen'): boolean {
  if (phase.value !== 'playing') return false
  if (!puzzle.swap(a, b)) return false
  // Marca ✓ las piezas que este movimiento dejó correctas, con su equipo.
  const newly = [a, b].filter(
    (pos) => puzzle.pieces.value[pos] === pos && lockedBy.value[pos] === null,
  )
  if (newly.length > 0) {
    const next = [...lockedBy.value]
    newly.forEach((pos) => (next[pos] = team))
    lockedBy.value = next
  }
  const who = team === 'screen' ? 'La pantalla' : teamName(team)
  lastMove.value =
    `${who} movió ${a + 1} ↔ ${b + 1}` +
    (newly.length > 0 ? ` · ✓ ${newly.map((pos) => pos + 1).join(', ')} correcta` : '')
  return true
}

/** Cierra la carrera: gana quien completó (o quien iba adelante al tiempo). */
function finishRound(roundWinner: TeamId | null): void {
  if (phase.value !== 'playing') return
  timer.pause()
  winner.value = roundWinner
  phase.value = 'completed'
  if (roundWinner && !awards.value[roundWinner].escena) {
    toggleAward(roundWinner, 'escena')
  }
  lastMove.value = roundWinner
    ? `🏆 ${teamName(roundWinner)} colocó más piezas correctas y gana la escena`
    : '⏰ Empate en piezas correctas'
}

function onTimeUp(): void {
  beep()
  finishRound(leaderWinner())
}

/** Botón del líder: completa el tablero y gana quien más piezas colocó. */
function completeBoth(): void {
  const roundWinner = leaderWinner()
  puzzle.solve()
  lockedBy.value = lockedBy.value.map((by) => by ?? 'screen')
  finishRound(roundWinner)
}

function handleRemoteMessage(message: ControllerMessage): void {
  if (message.type === 'hello') return
  if (message.type === 'admin') {
    handleAdminAction(message.action)
    return
  }
  if (message.type === 'award') {
    if (phase.value === 'completed' || phase.value === 'revealed') {
      toggleAward(message.team, message.category)
    }
    return
  }
  if (phase.value !== 'playing') {
    remote.reject(message.team, 'Espera a que empiece la escena.')
    return
  }
  if (!doSwap(message.a, message.b, message.team)) {
    remote.reject(message.team, 'Ese movimiento no se puede: una de las piezas ya está en su lugar.')
  }
}

/** El facilitador (QR admin) corre el juego desde su teléfono. */
function handleAdminAction(action: string): void {
  switch (action) {
    case 'start-game':
      if (phase.value === 'start' || phase.value === 'final') startGame()
      break
    case 'timer-toggle':
      if (phase.value === 'playing') timer.toggle()
      break
    case 'timer-reset':
      timer.reset(ROUND_SECONDS)
      break
    case 'hint':
      if (phase.value === 'playing') showHint()
      break
    case 'shuffle':
      if (phase.value === 'playing') {
        puzzle.shuffle()
        resetLockedBy()
      }
      break
    case 'complete':
      if (phase.value === 'playing') completeBoth()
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

/** Toque directo en el tablero: suma al equipo de la computadora, si hay. */
function onBoardTap(pos: number): void {
  if (puzzle.isLocked(pos)) return
  if (puzzle.selected.value === null || puzzle.selected.value === pos) {
    puzzle.tap(pos)
  } else {
    doSwap(puzzle.selected.value, pos, screenTeam.value ?? 'screen')
  }
}

function onBoardSwap(a: number, b: number): void {
  doSwap(a, b, screenTeam.value ?? 'screen')
}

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

// Al completarse el tablero grande, gana quien más piezas correctas puso.
watch(puzzle.isComplete, (complete) => {
  if (complete && phase.value === 'playing') finishRound(leaderWinner())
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
  winner.value = null
  lastMove.value = ''
  awards.value = emptyAwards()
  cluesShown.value = 0
  peeking.value = false
  puzzle.setSize(difficulty.value.cols, difficulty.value.rows)
  resetLockedBy()
  timer.reset(ROUND_SECONDS)
  phase.value = 'playing'
  // La ronda arranca arriba: el temporizador nunca queda bajo el encabezado.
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
  <AdminController
    v-if="controllerParams?.team === 'admin'"
    :params="controllerParams"
  />
  <PhoneController
    v-else-if="controllerParams"
    :params="controllerParams as typeof controllerParams & { team: 'azul' | 'dorado' }"
  />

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
      :phones-on="remote.enabled.value"
      :admin-connected="remote.connected.value.admin"
      @start="startGame"
      @toggle-phones="togglePhones"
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
          🏁 Carrera de 3 minutos: gana quien más piezas correctas coloque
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

      <p v-if="phase !== 'playing' && winner" class="turn-banner" aria-live="polite">
        🏆 <strong :class="winner">{{ teamName(winner) }}</strong> ganó la carrera: {{ teamCorrect[winner] }} piezas correctas
      </p>
      <p v-else-if="phase === 'playing'" class="turn-banner" aria-live="polite">
        🏁 ¡A armar! Toquen los números en su teléfono; cada ✓ suma para su equipo
        <span v-if="remote.enabled.value" class="turn-dots">
          <span :class="{ on: remote.connected.value.azul }">● {{ teamName('azul') }}</span>
          <span :class="{ on: remote.connected.value.dorado }">● {{ teamName('dorado') }}</span>
          <span :class="{ on: remote.connected.value.admin }">● Facilitador</span>
        </span>
      </p>

      <section class="big-board">
        <div class="team-strip" aria-live="polite">
          <span class="team-chip azul">
            {{ teamName('azul') }}{{ screenTeam === 'azul' ? ' 🖥️' : '' }} · ✓ {{ teamCorrect.azul }}
          </span>
          <span class="board-progress">
            {{ puzzle.correctCount.value }}/{{ puzzle.total.value }} piezas correctas
          </span>
          <span class="team-chip dorado">
            {{ teamName('dorado') }}{{ screenTeam === 'dorado' ? ' 🖥️' : '' }} · ✓ {{ teamCorrect.dorado }}
          </span>
        </div>
        <PuzzleBoard
          :image="scene.image"
          :pieces="puzzle.pieces.value"
          :cols="puzzle.cols.value"
          :rows="puzzle.rows.value"
          :selected="puzzle.selected.value"
          :peeking="peeking"
          :solved="phase === 'completed' || phase === 'revealed'"
          :show-numbers="true"
          :locked-by="lockedBy"
          @tap="onBoardTap"
          @swap="onBoardSwap"
        />
      </section>

      <template v-if="phase === 'playing'">
        <div class="controls">
          <div class="screen-team" role="group" aria-label="Equipo de la computadora">
            <span class="screen-team-label">🖥️ Esta computadora juega como:</span>
            <div class="screen-team-btns">
              <button
                type="button"
                class="btn"
                :class="{ active: screenTeam === null }"
                @click="screenTeam = null"
              >
                Ninguno
              </button>
              <button
                type="button"
                class="btn btn-azul"
                :class="{ active: screenTeam === 'azul' }"
                @click="screenTeam = 'azul'"
              >
                {{ teamName('azul') }}
              </button>
              <button
                type="button"
                class="btn btn-dorado"
                :class="{ active: screenTeam === 'dorado' }"
                @click="screenTeam = 'dorado'"
              >
                {{ teamName('dorado') }}
              </button>
            </div>
            <span v-if="screenTeam" class="screen-team-hint">
              Toca o arrastra las piezas en pantalla: cada ✓ suma para {{ teamName(screenTeam) }}.
            </span>
          </div>
          <button type="button" class="btn" @click="handleAdminAction('shuffle')">Mezclar de nuevo</button>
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
          <button type="button" class="btn" @click="completeBoth">Completar</button>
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

.big-board {
  max-width: 1100px;
  margin-inline: auto;
}

.team-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  margin-bottom: 0.6rem;
  font-size: clamp(1.15rem, 3vw, 1.6rem);
  font-weight: 900;
}

.team-chip.azul {
  color: #7db4ff;
}

.team-chip.dorado {
  color: var(--gold-light);
}

.board-progress {
  color: var(--muted);
  font-size: 0.72em;
}

.controls {
  max-width: 980px;
  margin: 1rem auto 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  justify-content: center;
}

.screen-team {
  display: grid;
  gap: 0.45rem;
  padding: 0.8rem;
  border: 2px solid var(--line);
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.05);
}

.screen-team-label {
  font-weight: 900;
}

.screen-team-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.screen-team-btns .btn {
  flex: 1;
}

.screen-team-btns .btn.active {
  border-color: var(--gold-light);
  background: rgba(245, 179, 1, 0.22);
  color: var(--gold-light);
}

.screen-team-btns .btn-azul.active {
  border-color: #7db4ff;
  background: rgba(47, 127, 224, 0.35);
  color: var(--white);
}

.screen-team-hint {
  color: var(--muted);
  font-weight: 700;
  font-size: 0.92em;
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
/* --- Pantalla de 100" (16:9, 1920x1080 en adelante) -----------------------
   UN rompecabezas grande a la izquierda ocupando casi todo el alto,
   temporizador y controles en una columna derecha. Sin scroll. */
@media (min-width: 1100px) and (orientation: landscape) {
  .layout {
    padding: 0.9rem 1.4rem 1.1rem;
  }

  .stage {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(320px, 21vw, 420px);
    grid-template-rows: auto auto auto minmax(0, 1fr);
    column-gap: 1.4rem;
    align-items: start;
    max-width: 2400px;
    margin-inline: auto;
  }

  .turn-banner {
    grid-column: 1;
    grid-row: 1;
    max-width: none;
    margin-bottom: 0.55rem;
  }

  .big-board {
    grid-column: 1;
    grid-row: 2 / span 3;
    width: min(100%, calc((100dvh - 470px) * 4 / 3));
    max-width: none;
    margin-inline: auto;
  }

  .stage :deep(.board) {
    width: 100%;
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

  .controls {
    grid-column: 2;
    grid-row: 3;
    max-width: none;
    margin-top: 0;
    flex-direction: column;
    align-items: stretch;
  }

  .controls .btn {
    width: 100%;
  }

  .clues {
    grid-column: 2;
    grid-row: 4;
    max-width: none;
    margin-top: 0.9rem;
  }

  .team-strip {
    flex-wrap: nowrap;
    white-space: nowrap;
    font-size: clamp(1rem, 1.6vw, 1.45rem);
  }

  .stage :deep(.panel) {
    grid-column: 2;
    grid-row: 3 / span 2;
    max-width: none;
    margin-top: 0;
    max-height: calc(100dvh - 330px);
    overflow-y: auto;
  }
}
</style>
