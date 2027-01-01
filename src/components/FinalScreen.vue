<script setup lang="ts">
import { computed } from 'vue'
import type { Team } from '../types'

/** Pantalla final: ganador o empate, marcador y jugar otra vez. */
const props = defineProps<{
  teams: Team[]
}>()

const emit = defineEmits<{
  restart: []
}>()

const winner = computed<Team | null>(() => {
  const [a, b] = props.teams as [Team, Team]
  if (a.score === b.score) return null
  return a.score > b.score ? a : b
})
</script>

<template>
  <section class="final card">
    <p class="trophy" aria-hidden="true">🏆</p>
    <h2 class="headline">
      <template v-if="winner">¡Ganó {{ winner.name }}!</template>
      <template v-else>¡Empate!</template>
    </h2>

    <div class="final-scores">
      <div
        v-for="team in teams"
        :key="team.id"
        class="final-team"
        :class="[team.id, { winner: winner?.id === team.id }]"
      >
        <span class="name">{{ team.name }}</span>
        <span class="score">{{ team.score }}</span>
      </div>
    </div>

    <p class="verse">
      “Pero sed hacedores de la palabra, y no tan solamente oidores.”
      <span>Santiago 1:22</span>
    </p>

    <button type="button" class="btn btn-primary btn-big" @click="emit('restart')">
      Jugar otra vez
    </button>
  </section>
</template>

<style scoped>
.final {
  max-width: 760px;
  margin: 2rem auto;
  text-align: center;
}

.trophy {
  font-size: 4rem;
  margin: 0;
}

.headline {
  font-size: clamp(2.2rem, 6vw, 3.6rem);
  margin: 0.4rem 0 1.4rem;
  color: var(--gold-light);
}

.final-scores {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.6rem;
}

@media (max-width: 560px) {
  .final-scores {
    grid-template-columns: 1fr;
  }
}

.final-team {
  display: grid;
  gap: 0.3rem;
  padding: 1.1rem;
  border: 3px solid var(--line);
  border-radius: var(--radius);
}

.final-team.azul {
  border-color: var(--blue);
}

.final-team.dorado {
  border-color: var(--gold);
}

.final-team.winner {
  background: rgba(245, 179, 1, 0.14);
  box-shadow: 0 0 0 3px rgba(245, 179, 1, 0.35);
}

.name {
  font-size: 1.3rem;
  font-weight: 800;
}

.score {
  font-size: 3rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.verse {
  font-size: clamp(1.05rem, 2.8vw, 1.3rem);
  line-height: 1.55;
  color: var(--muted);
  max-width: 560px;
  margin: 0 auto 1.6rem;
}

.verse span {
  display: block;
  margin-top: 0.35rem;
  font-weight: 800;
  color: var(--gold-light);
}

@media (min-width: 1400px) {
  .final {
    max-width: 1150px;
  }
}
</style>
