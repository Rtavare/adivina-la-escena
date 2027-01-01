<script setup lang="ts">
import type { Team } from '../types'

/** Marcador y progreso de rondas. Siempre visible durante el juego. */
defineProps<{
  teams: Team[]
  round: number // 1-based
  totalRounds: number
}>()
</script>

<template>
  <div class="scoreboard">
    <div class="round" aria-label="`Escena ${round} de ${totalRounds}`">
      <span class="round-label">Escena {{ round }} de {{ totalRounds }}</span>
      <span class="dots" aria-hidden="true">
        <span
          v-for="i in totalRounds"
          :key="i"
          class="dot"
          :class="{ done: i < round, current: i === round }"
        />
      </span>
    </div>

    <div
      v-for="team in teams"
      :key="team.id"
      class="chip"
      :class="team.id"
    >
      <span class="team-name">{{ team.name }}</span>
      <span class="points">{{ team.score }}</span>
    </div>
  </div>
</template>

<style scoped>
.scoreboard {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1rem;
}

.round {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-weight: 800;
  white-space: nowrap;
}

.dots {
  display: flex;
  gap: 0.32rem;
}

.dot {
  width: 0.68rem;
  height: 0.68rem;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.45);
}

.dot.done {
  background: var(--gold);
  border-color: var(--gold);
}

.dot.current {
  background: var(--white);
  border-color: var(--white);
  box-shadow: 0 0 0 3px rgba(245, 179, 1, 0.45);
}

.chip {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.32rem 0.45rem 0.32rem 0.95rem;
  border-radius: 999px;
  font-weight: 700;
  min-height: 2.6rem;
}

.chip.azul {
  background: var(--blue-dark);
}

.chip.dorado {
  background: var(--gold-dark);
}

.points {
  background: rgba(0, 0, 0, 0.28);
  border-radius: 999px;
  padding: 0.12rem 0.7rem;
  font-size: 1.25rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
</style>
