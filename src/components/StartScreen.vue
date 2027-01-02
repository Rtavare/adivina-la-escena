<script setup lang="ts">
import { DIFFICULTIES, type DifficultyId, type GameMode } from '../types'

/** Pantalla inicial: QR de entrada, cómo se juega y dificultad. */
defineProps<{
  difficulty: DifficultyId
  mode: GameMode
  /** Sala abierta (QR activo) y cuántos jugadores ya entraron. */
  phonesOn?: boolean
  playerCount?: number
  adminConnected?: boolean
}>()

const emit = defineEmits<{
  'update:difficulty': [value: DifficultyId]
  'update:mode': [value: GameMode]
  togglePhones: []
}>()
</script>

<template>
  <section class="start card">
    <h1 class="title">Adivina la escena</h1>
    <p class="subtitle">Rompecabezas bíblico · Sociedad de Jóvenes</p>

    <fieldset class="difficulty mode-picker">
      <legend>Modo de juego</legend>
      <label class="option" :class="{ active: mode === 'group' }">
        <input
          type="radio"
          name="mode"
          value="group"
          :checked="mode === 'group'"
          @change="emit('update:mode', 'group')"
        />
        👥 Grupo con facilitador
      </label>
      <label
        class="option"
        :class="{ active: mode === 'duel', disabled: (playerCount ?? 0) > 2 }"
      >
        <input
          type="radio"
          name="mode"
          value="duel"
          :checked="mode === 'duel'"
          :disabled="(playerCount ?? 0) > 2"
          @change="emit('update:mode', 'duel')"
        />
        ⚔️ Duelo 1 contra 1 · sin facilitador
      </label>
    </fieldset>

    <button type="button" class="btn btn-phones" @click="emit('togglePhones')">
      {{ mode === 'duel' ? '📱 QR para los 2 duelistas' : '📱 QR para entrar + facilitador' }}{{ phonesOn ? ' — sala abierta' : '' }}
    </button>
    <p class="phones-hint">
      <template v-if="mode === 'duel' && playerCount">⚔️ Duelistas dentro: {{ playerCount }} de 2{{ playerCount >= 2 ? ' — ¡listos para el duelo!' : ' — falta uno.' }}</template>
      <template v-else-if="playerCount">🎉 Ya entraron {{ playerCount }} {{ playerCount === 1 ? 'jugador' : 'jugadores' }}. ¡Que sigan llegando!</template>
      <template v-else-if="mode === 'duel'">Los dos escanean el mismo código y entran con su nombre. Sin facilitador: cualquiera de los dos empieza desde su teléfono.</template>
      <template v-else>Todos escanean el mismo código y entran con su nombre. El líder escanea el del facilitador.</template>
    </p>

    <ol class="how">
      <li v-if="mode === 'duel'">📱 Escanea el código QR, escribe tu nombre y ¡ya estás dentro! Cuando estén los dos duelistas, cualquiera toca <strong>Empezar el duelo</strong> en su teléfono y el tiempo arranca solo.</li>
      <li v-else>📱 Escanea el código QR, escribe tu nombre y ¡ya estás dentro! Espera en la sala: el juego arranca cuando el facilitador dé la señal.</li>
      <li>🧩 Tu rompecabezas aparece en tu pantalla: toca dos piezas (o arrastra una) para cambiarlas de lugar. Si aciertas, la pieza se queda marcada ✓ y tu contador sigue subiendo.</li>
      <li>⏱️ Tienes 3 minutos. Cada pieza correcta vale <strong>10 puntos</strong> y terminar primero da bono extra. La tabla de posiciones se ve en la pantalla grande.</li>
      <li>🤔 Y al final, a pensar {{ mode === 'duel' ? 'entre los dos' : 'entre todos' }}: ¿qué escena es? ¿Quiénes aparecen? ¿Qué nos enseña?</li>
    </ol>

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

    <button
      v-if="!phonesOn"
      type="button"
      class="btn btn-primary btn-big"
      @click="emit('togglePhones')"
    >
      Abrir la sala para que entren
    </button>
    <p v-else class="waiting" aria-live="polite">
      <template v-if="mode === 'duel'">
        <template v-if="(playerCount ?? 0) >= 2">
          ⚔️ ¡Los dos duelistas están dentro! Cualquiera de los dos toca
          <strong>Empezar el duelo</strong> en su teléfono y ¡a jugar!
        </template>
        <template v-else>
          ⏳ Sala abierta. Falta {{ 2 - (playerCount ?? 0) === 1 ? 'un duelista' : 'los dos duelistas' }}:
          escaneen el código y entren con su nombre.
        </template>
      </template>
      <template v-else-if="adminConnected">
        👩‍🏫 Facilitador conectado ✓ — cuando todos estén dentro, el facilitador toca
        <strong>Empezar el juego</strong> en su teléfono y ¡a jugar!
      </template>
      <template v-else>
        ⏳ Sala abierta. Los jugadores ya pueden entrar; falta que el facilitador
        escanee su código para dar la señal de inicio.
      </template>
    </p>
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

.how {
  text-align: left;
  max-width: 560px;
  margin: 0 auto 1.6rem;
  font-size: clamp(1rem, 2.4vw, 1.15rem);
  line-height: 1.55;
  display: grid;
  gap: 0.45rem;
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

.mode-picker {
  margin-bottom: 1rem;
}

.option.disabled {
  opacity: 0.45;
  cursor: not-allowed;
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

  .phones-hint {
    margin: 0.35rem 0 0.7rem;
    font-size: clamp(1rem, 2.4vh, 1.25rem);
  }

  .how {
    max-width: 980px;
    margin-bottom: 0.85rem;
    font-size: clamp(1.05rem, 2.7vh, 1.45rem);
    line-height: 1.45;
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

<style scoped>
.waiting {
  margin: 1.2rem auto 0;
  max-width: 640px;
  padding: 1rem 1.2rem;
  border: 3px dashed var(--gold);
  border-radius: var(--radius);
  background: rgba(245, 179, 1, 0.1);
  font-size: clamp(1.05rem, 2.6vw, 1.3rem);
  font-weight: 800;
  line-height: 1.5;
}
</style>
