import { computed, onUnmounted, ref } from 'vue'

/**
 * Temporizador de cuenta regresiva.
 *
 * `onFinish` se llama una sola vez cuando llega a cero (App.vue lo usa para
 * sonar el beep). El intervalo se limpia solo si el componente se desmonta.
 */
export function useTimer(durationSeconds: number, onFinish?: () => void) {
  const remaining = ref(durationSeconds)
  const running = ref(false)
  const finished = ref(false)
  let intervalId: ReturnType<typeof setInterval> | null = null

  const display = computed(() => {
    const m = Math.floor(remaining.value / 60)
    const s = remaining.value % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  })

  function clearTimer(): void {
    if (intervalId !== null) {
      clearInterval(intervalId)
      intervalId = null
    }
    running.value = false
  }

  function tick(): void {
    if (remaining.value > 0) {
      remaining.value -= 1
    }
    if (remaining.value <= 0) {
      remaining.value = 0
      finished.value = true
      clearTimer()
      onFinish?.()
    }
  }

  function start(): void {
    if (running.value || finished.value) return
    running.value = true
    intervalId = setInterval(tick, 1000)
  }

  function pause(): void {
    clearTimer()
  }

  function toggle(): void {
    if (running.value) pause()
    else start()
  }

  function reset(newDuration = durationSeconds): void {
    clearTimer()
    remaining.value = newDuration
    finished.value = false
  }

  onUnmounted(clearTimer)

  return { remaining, running, finished, display, start, pause, toggle, reset }
}

export type UseTimer = ReturnType<typeof useTimer>
