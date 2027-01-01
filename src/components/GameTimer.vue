<script setup lang="ts">
/** Temporizador visible con controles del líder. */
defineProps<{
  display: string
  running: boolean
  finished: boolean
  muted: boolean
}>()

const emit = defineEmits<{
  toggle: []
  reset: []
  toggleMute: []
}>()
</script>

<template>
  <div class="timer" :class="{ finished }">
    <span class="clock" role="timer" :aria-label="`Tiempo restante ${display}`">
      {{ finished ? '¡Tiempo!' : display }}
    </span>
    <button type="button" class="btn btn-ghost" @click="emit('toggle')">
      {{ running ? 'Pausar' : 'Iniciar' }}
    </button>
    <button type="button" class="btn btn-ghost" @click="emit('reset')">
      Reiniciar
    </button>
    <button
      type="button"
      class="btn btn-ghost"
      :aria-pressed="muted"
      @click="emit('toggleMute')"
    >
      {{ muted ? 'Sonido: no' : 'Sonido: sí' }}
    </button>
  </div>
</template>

<style scoped>
.timer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.clock {
  font-size: clamp(1.6rem, 4vw, 2.4rem);
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  min-width: 4.2ch;
  text-align: center;
  padding: 0.1rem 0.7rem;
  border: 2px solid var(--line);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
}

.timer.finished .clock {
  color: var(--white);
  background: var(--red);
  border-color: var(--red);
  animation: pulse 0.8s ease-in-out 3;
}

@keyframes pulse {
  50% {
    transform: scale(1.07);
  }
}
</style>
