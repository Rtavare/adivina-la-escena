<script setup lang="ts">
import { DIFFICULTIES, type DifficultyId } from '../types'

/** Pantalla inicial: nombres de equipo, dificultad y cómo se juega. */
defineProps<{
  azulName: string
  doradoName: string
  difficulty: DifficultyId
  /** Sala de teléfonos activa y facilitador ya conectado. */
  phonesOn?: boolean
  adminConnected?: boolean
}>()

const emit = defineEmits<{
  'update:azulName': [value: string]
  'update:doradoName': [value: string]
  'update:difficulty': [value: DifficultyId]
  start: []
  togglePhones: []
}>()
</script>

<template>
  <section class="start card">
    <h1 class="title">Adivina la escena</h1>
    <p class="subtitle">Rompecabezas bíblico · Sociedad de Jóvenes</p>

    <button type="button" class="btn btn-phones" @click="emit('togglePhones')">
      🎛️📱 QR del facilitador y los equipos{{ phonesOn ? ' — sala abierta' : '' }}
    </button>
    <p v-if="adminConnected" class="admin-on">● Facilitador conectado ✓</p>
    <p v-else class="phones-hint">
      Primero escanea el QR del facilitador; los nombres de equipo van después.
    </p>

    <ol class="how">
      <li>📱 Escaneen su código QR y entren a su equipo. ¿Un equipo no tiene teléfono? ¡No hay problema! Puede jugar desde la computadora.</li>
      <li>🧩 Miren bien la pantalla grande: toquen dos números y esas piezas cambian de lugar. Si aciertan, la pieza se marca ✓ con el color de su equipo.</li>
      <li>⏱️ Tienen 3 minutos. El equipo que más piezas correctas coloque se lleva <strong>100 puntos</strong>.</li>
      <li>🤔 Y al final, a pensar: ¿qué escena es? ¿Quiénes aparecen? ¿Qué nos enseña? Personajes <strong>50</strong> · Mensaje <strong>50</strong>.</li>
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

.btn-phones {
  font-size: clamp(1.05rem, 2.6vw, 1.3rem);
  font-weight: 900;
  padding: 0.8rem 1.4rem;
  border: 3px solid var(--gold);
  color: var(--gold-light);
  background: rgba(245, 179, 1, 0.14);
}

.phones-hint {
  margin: 0.5rem 0 1.2rem;
  color: var(--muted);
  font-weight: 700;
}

.admin-on {
  margin: 0.5rem 0 1.2rem;
  color: #7ee2a0;
  font-weight: 900;
  font-size: 1.1rem;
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

/* TV de la iglesia: la tarjeta llena la pantalla, letra grande y todo
   (incluido Empezar) visible sin scroll, también a 720p con zoom. */
@media (min-width: 900px) and (orientation: landscape) {
  .start {
    max-width: min(1400px, 96vw);
    margin: 0.4rem auto;
    padding: 0.9rem 2.2rem 1.1rem;
  }

  .title {
    font-size: clamp(2.6rem, 7vh, 4.6rem);
  }

  .subtitle {
    margin: 0.15rem 0 0.7rem;
    font-size: clamp(1.1rem, 2.8vh, 1.5rem);
  }

  .btn-phones {
    font-size: clamp(1.15rem, 3vh, 1.5rem);
    padding: 0.65rem 1.8rem;
  }

  .phones-hint,
  .admin-on {
    margin: 0.35rem 0 0.7rem;
    font-size: clamp(1rem, 2.4vh, 1.25rem);
  }

  .how {
    max-width: 980px;
    margin-bottom: 0.85rem;
    font-size: clamp(1.05rem, 2.7vh, 1.45rem);
    line-height: 1.45;
  }

  .teams {
    margin-bottom: 0.85rem;
  }

  .field {
    font-size: 1.15rem;
  }

  .field input {
    font-size: 1.35rem;
    padding: 0.55rem 0.9rem;
  }

  .difficulty {
    margin-bottom: 0.9rem;
    padding: 0.6rem;
    font-size: 1.1rem;
  }

  .btn-big {
    font-size: clamp(1.25rem, 3.2vh, 1.6rem);
    padding: 0.7rem 2.6rem;
    min-height: 3.2rem;
  }
}
</style>
