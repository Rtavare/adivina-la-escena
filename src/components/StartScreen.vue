<script setup lang="ts">
import { DIFFICULTIES, type DifficultyId } from '../types'

/** Pantalla inicial: nombres de equipo, dificultad y cómo se juega. */
defineProps<{
  azulName: string
  doradoName: string
  difficulty: DifficultyId
}>()

const emit = defineEmits<{
  'update:azulName': [value: string]
  'update:doradoName': [value: string]
  'update:difficulty': [value: DifficultyId]
  start: []
}>()
</script>

<template>
  <section class="start card">
    <h1 class="title">Adivina la escena</h1>
    <p class="subtitle">Rompecabezas bíblico · Sociedad de Jóvenes</p>

    <ol class="how">
      <li>🏁 Carrera: un solo rompecabezas grande en pantalla; cada equipo toca los números en su teléfono y gana quien más piezas correctas (✓) coloque en 3 minutos.</li>
      <li>Al completarla, respondan: ¿qué escena es?, ¿quiénes son los personajes?, ¿cuál es el mensaje?</li>
      <li>Escena <strong>100</strong> · Personajes <strong>50</strong> · Mensaje <strong>50</strong>. ¡Gana el equipo con más puntos!</li>
    </ol>

    <div class="teams">
      <label class="field azul">
        <span>Equipo 1</span>
        <input
          :value="azulName"
          maxlength="24"
          autocomplete="off"
          @input="emit('update:azulName', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <label class="field dorado">
        <span>Equipo 2</span>
        <input
          :value="doradoName"
          maxlength="24"
          autocomplete="off"
          @input="emit('update:doradoName', ($event.target as HTMLInputElement).value)"
        />
      </label>
    </div>

    <fieldset class="difficulty">
      <legend>Dificultad del rompecabezas</legend>
      <label
        v-for="d in DIFFICULTIES"
        :key="d.id"
        class="option"
        :class="{ active: difficulty === d.id }"
      >
        <input
          type="radio"
          name="difficulty"
          :value="d.id"
          :checked="difficulty === d.id"
          @change="emit('update:difficulty', d.id)"
        />
        {{ d.label }}
      </label>
    </fieldset>

    <button type="button" class="btn btn-primary btn-big" @click="emit('start')">
      Empezar el juego
    </button>
  </section>
</template>

<style scoped>
.start {
  max-width: 760px;
  margin: 2rem auto;
  text-align: center;
}

.title {
  font-size: clamp(2.4rem, 7vw, 4.2rem);
  margin: 0;
  line-height: 1.05;
  color: var(--gold-light);
}

.subtitle {
  margin: 0.4rem 0 1.4rem;
  font-size: clamp(1rem, 2.6vw, 1.3rem);
  color: var(--muted);
  font-weight: 600;
}

.how {
  text-align: left;
  max-width: 560px;
  margin: 0 auto 1.6rem;
  font-size: clamp(1rem, 2.4vw, 1.15rem);
  line-height: 1.55;
  display: grid;
  gap: 0.45rem;
}

.teams {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.4rem;
}

@media (max-width: 560px) {
  .teams {
    grid-template-columns: 1fr;
  }
}

.field {
  display: grid;
  gap: 0.35rem;
  text-align: left;
  font-weight: 800;
}

.field input {
  font: inherit;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--white);
  background: rgba(255, 255, 255, 0.08);
  border: 2px solid var(--line);
  border-radius: 12px;
  padding: 0.65rem 0.9rem;
  width: 100%;
  box-sizing: border-box;
}

.field.azul input {
  border-color: var(--blue);
}

.field.dorado input {
  border-color: var(--gold);
}

.difficulty {
  border: 2px solid var(--line);
  border-radius: var(--radius);
  padding: 0.9rem;
  margin: 0 0 1.6rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  justify-content: center;
}

.difficulty legend {
  font-weight: 800;
  padding: 0 0.5rem;
}

.option {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 1rem;
  border: 2px solid var(--line);
  border-radius: 999px;
  font-weight: 700;
  cursor: pointer;
}

.option.active {
  border-color: var(--gold);
  background: rgba(245, 179, 1, 0.16);
  color: var(--gold-light);
}

@media (min-width: 1400px) {
  .start {
    max-width: 1150px;
  }
}
</style>
