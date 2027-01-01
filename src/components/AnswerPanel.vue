<script setup lang="ts">
import {
  SCORE_LABELS,
  SCORE_POINTS,
  type RoundAwards,
  type Scene,
  type ScoreCategory,
  type Team,
  type TeamId,
} from '../types'

/**
 * Panel del líder después de completar el rompecabezas.
 *
 * Antes de revelar solo muestra las tres preguntas (la respuesta no existe en
 * el DOM todavía). Al revelar, muestra escena, referencia, personajes y
 * mensaje, con botones de puntos por equipo que se pueden quitar con otro
 * toque (sin doble conteo: el estado vive en `awards`).
 */
defineProps<{
  scene: Scene
  revealed: boolean
  teams: Team[]
  awards: RoundAwards
  isLastRound: boolean
}>()

const emit = defineEmits<{
  reveal: []
  toggleAward: [team: TeamId, category: ScoreCategory]
  next: []
}>()

const categories: ScoreCategory[] = ['escena', 'personajes', 'mensaje']
</script>

<template>
  <section class="panel card">
    <template v-if="!revealed">
      <h2 class="prompt">¡Escena completada!</h2>
      <ul class="questions">
        <li>¿Qué escena es?</li>
        <li>¿Quiénes son los personajes?</li>
        <li>¿Cuál es el mensaje?</li>
      </ul>
      <button type="button" class="btn btn-primary btn-big" @click="emit('reveal')">
        Revelar respuesta
      </button>
    </template>

    <template v-else>
      <h2 class="answer-title">{{ scene.title }}</h2>
      <p class="reference">{{ scene.reference }}</p>
      <p class="detail"><strong>Personajes:</strong> {{ scene.characters }}</p>
      <p class="detail"><strong>Mensaje:</strong> {{ scene.message }}</p>

      <div class="scoring">
        <div v-for="team in teams" :key="team.id" class="team-score" :class="team.id">
          <h3>{{ team.name }}</h3>
          <div class="award-row">
            <button
              v-for="cat in categories"
              :key="cat"
              type="button"
              class="btn award"
              :class="{ active: awards[team.id][cat] }"
              :aria-pressed="awards[team.id][cat]"
              @click="emit('toggleAward', team.id, cat)"
            >
              {{ SCORE_LABELS[cat] }} +{{ SCORE_POINTS[cat] }}
            </button>
          </div>
        </div>
      </div>

      <button type="button" class="btn btn-primary btn-big" @click="emit('next')">
        {{ isLastRound ? 'Ver resultado final' : 'Siguiente escena' }}
      </button>
    </template>
  </section>
</template>

<style scoped>
.panel {
  max-width: 980px;
  margin: 1rem auto 0;
  text-align: center;
}

.prompt,
.answer-title {
  font-size: clamp(1.8rem, 5vw, 2.8rem);
  margin: 0 0 0.6rem;
  color: var(--gold-light);
}

.questions {
  list-style: none;
  padding: 0;
  margin: 0 0 1.2rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1.6rem;
  justify-content: center;
  font-size: clamp(1.1rem, 3vw, 1.5rem);
  font-weight: 800;
}

.reference {
  margin: 0 0 0.8rem;
  font-size: clamp(1.1rem, 3vw, 1.4rem);
  font-weight: 800;
  color: var(--muted);
}

.detail {
  margin: 0.35rem auto;
  max-width: 720px;
  font-size: clamp(1.05rem, 2.6vw, 1.3rem);
  line-height: 1.5;
}

.scoring {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin: 1.3rem 0;
}

@media (max-width: 640px) {
  .scoring {
    grid-template-columns: 1fr;
  }
}

.team-score {
  border: 2px solid var(--line);
  border-radius: var(--radius);
  padding: 0.9rem;
}

.team-score.azul {
  border-color: var(--blue);
}

.team-score.dorado {
  border-color: var(--gold);
}

.team-score h3 {
  margin: 0 0 0.7rem;
  font-size: 1.25rem;
}

.award-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
}

.award.active {
  background: var(--gold);
  border-color: var(--gold);
  color: var(--ink);
}
</style>
