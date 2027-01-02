<script setup lang="ts">
import { computed } from 'vue'

import Leaderboard from './Leaderboard.vue'
import { rankFinal } from '../game/players'
import type { PlayerState } from '../types'

/** Pantalla final: podio de los mejores jugadores y jugar otra vez. */
const props = defineProps<{
  players: PlayerState[]
  total: number
}>()

const emit = defineEmits<{
  restart: []
}>()

const ranked = computed(() => rankFinal(props.players))
const winner = computed<PlayerState | null>(() => ranked.value[0] ?? null)
const podium = computed(() => ranked.value.slice(0, 3))
const rest = computed(() => ranked.value.slice(3))
</script>

<template>
  <section class="final card">
    <p class="game-over">🏁 ¡Juego terminado!</p>
    <p class="trophy" aria-hidden="true">🏆</p>
    <h2 class="headline">
      <template v-if="winner">¡Ganó {{ winner.name }}!</template>
      <template v-else>¡Gracias por jugar!</template>
    </h2>

    <div v-if="podium.length > 0" class="podium">
      <div
        v-for="(player, index) in podium"
        :key="player.id"
        class="podium-place"
        :class="{ winner: index === 0 }"
      >
        <span class="medal">{{ ['🥇', '🥈', '🥉'][index] }}</span>
        <span class="name">{{ player.name }}</span>
        <span class="score">{{ player.score }}</span>
        <span class="detail">✓ {{ player.totalCorrect }} piezas en total</span>
      </div>
    </div>
    <p v-else class="no-players">Esta vez no entraron jugadores por teléfono.</p>

    <Leaderboard v-if="rest.length > 0" :players="rest" :total="total" :start-rank="4" class="rest" />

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

.game-over {
  margin: 0;
  font-size: clamp(1.3rem, 4vw, 2rem);
  font-weight: 900;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--gold-light);
  animation: game-over-bounce 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

@keyframes game-over-bounce {
  0% { opacity: 0; transform: translateY(34px) scale(0.75); }
  60% { opacity: 1; transform: translateY(-8px) scale(1.05); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  .game-over { animation: none; }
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

.podium {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1rem;
  margin-bottom: 1.6rem;
}

.podium-place {
  display: grid;
  gap: 0.3rem;
  padding: 1.1rem;
  border: 3px solid var(--line);
  border-radius: var(--radius);
}

.podium-place.winner {
  border-color: var(--gold);
  background: rgba(245, 179, 1, 0.14);
  box-shadow: 0 0 0 3px rgba(245, 179, 1, 0.35);
}

.medal {
  font-size: 2.4rem;
}

.detail {
  color: var(--muted);
  font-weight: 700;
}

.no-players {
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--muted);
}

.rest {
  margin-bottom: 1.6rem;
  text-align: left;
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
