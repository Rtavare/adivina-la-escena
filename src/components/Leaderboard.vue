<script setup lang="ts">
import type { PlayerState } from '../types'

/**
 * Tabla de posiciones en vivo: lugar, nombre, contador ✓ con barra de
 * progreso y puntos. Letra grande para leerse en la TV de 100".
 */
defineProps<{
  /** Jugadores ya ordenados (rankRound o rankFinal). */
  players: PlayerState[]
  total: number
  /** Resalta a este jugador (en su teléfono: "eres tú"). */
  highlightId?: string | null
  /** Muestra puntos de la ronda junto al total. */
  showRoundScore?: boolean
  /** Lugar del primer jugador de la lista (para listas parciales). */
  startRank?: number
}>()

const MEDALS = ['🥇', '🥈', '🥉']
</script>

<template>
  <ol class="leaderboard">
    <li
      v-for="(player, index) in players"
      :key="player.id"
      class="row"
      :class="{ first: (startRank ?? 1) + index === 1, mine: player.id === highlightId, finished: player.finished }"
    >
      <span class="rank">{{ MEDALS[(startRank ?? 1) + index - 1] ?? (startRank ?? 1) + index }}</span>
      <span class="who">
        <span class="name">
          {{ player.name }}
          <span v-if="player.id === highlightId" class="you">(tú)</span>
          <span v-if="player.finished" class="done">🏁 ¡terminó!</span>
        </span>
        <span class="bar" role="progressbar" :aria-valuenow="player.correctCount"
          :aria-valuemax="total" :aria-label="`Progreso de ${player.name}`">
          <span
            class="fill"
            :style="{ width: `${total ? (player.correctCount / total) * 100 : 0}%` }"
          />
        </span>
      </span>
      <span class="counter">✓ {{ player.correctCount }}/{{ total }}</span>
      <span class="score">
        {{ player.score }} pts
        <small v-if="showRoundScore && player.roundScore > 0">+{{ player.roundScore }}</small>
      </span>
    </li>
    <li v-if="players.length === 0" class="empty">
      Todavía no hay jugadores… ¡escaneen el QR y entren! 📱
    </li>
  </ol>
</template>

<style scoped>
.leaderboard {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.55rem;
  width: 100%;
}

.row {
  display: grid;
  grid-template-columns: 3.2rem minmax(0, 1fr) auto auto;
  align-items: center;
  gap: clamp(0.6rem, 2vw, 1.2rem);
  padding: clamp(0.55rem, 1.6vh, 0.9rem) clamp(0.8rem, 2vw, 1.3rem);
  border-radius: var(--radius);
  border: 2px solid var(--line);
  background: rgba(255, 255, 255, 0.05);
  font-weight: 800;
}

.row.first {
  border-color: var(--gold);
  background: rgba(245, 179, 1, 0.16);
}

.row.mine {
  border-color: #7db4ff;
  background: rgba(47, 127, 224, 0.22);
}

.rank {
  font-size: clamp(1.4rem, 3.4vh, 2.1rem);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.who {
  display: grid;
  gap: 0.35rem;
  min-width: 0;
}

.name {
  font-size: clamp(1.2rem, 3.2vh, 1.9rem);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.you {
  color: #7db4ff;
  font-size: 0.75em;
}

.done {
  color: #7ee2a0;
  font-size: 0.75em;
}

.bar {
  display: block;
  height: 0.8rem;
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

.counter {
  font-size: clamp(1.3rem, 3.6vh, 2.2rem);
  color: var(--gold-light);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.score {
  display: grid;
  text-align: right;
  font-size: clamp(1.1rem, 3vh, 1.7rem);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.score small {
  color: #7ee2a0;
  font-size: 0.72em;
}

.empty {
  text-align: center;
  font-size: clamp(1.15rem, 3vh, 1.6rem);
  font-weight: 800;
  color: var(--muted);
  padding: 1.2rem;
  border: 2px dashed var(--line);
  border-radius: var(--radius);
}
</style>
