<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import AnswerPanel from './components/AnswerPanel.vue'
import FinalScreen from './components/FinalScreen.vue'
import GameTimer from './components/GameTimer.vue'
import PuzzleBoard from './components/PuzzleBoard.vue'
import Scoreboard from './components/Scoreboard.vue'
import StartScreen from './components/StartScreen.vue'
import { usePuzzle } from './composables/usePuzzle'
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

const phase = ref<GamePhase>('start')
const roundIndex = ref(0)
const difficultyId = ref<DifficultyId>('normal')
const cluesShown = ref(0)
const peeking = ref(false)
const muted = ref(false)
const bigScreen = ref(false)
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
  <header class="topbar">
    <Scoreboard
      v-if="phase !== 'start'"
      :teams="teams"
      :round="roundIndex + 1"
      :total-rounds="SCENES.length"
    />
    <span v-else class="brand">Adivina la escena</span>

    <div class="top-actions">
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
    <StartScreen
      v-if="phase === 'start'"
      v-model:azul-name="teams[0]!.name"
      v-model:dorado-name="teams[1]!.name"
      v-model:difficulty="difficultyId"
      @start="startGame"
    />

    <template v-else-if="phase !== 'final'">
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

      <PuzzleBoard
        :image="scene.image"
        :pieces="puzzle.pieces.value"
        :cols="puzzle.cols.value"
        :rows="puzzle.rows.value"
        :selected="puzzle.selected.value"
        :peeking="peeking"
        :solved="phase === 'completed' || phase === 'revealed'"
        @tap="puzzle.tap"
        @swap="puzzle.swap"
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
    </template>

    <FinalScreen v-else :teams="teams" @restart="restart" />
  </main>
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
