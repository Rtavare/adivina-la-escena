import { computed, ref } from 'vue'

/**
 * Lógica del rompecabezas, separada de la vista.
 *
 * Modelo mental:
 * - El tablero tiene `cols * rows` posiciones (0..n-1, en orden de lectura).
 * - `pieces[pos]` dice qué pieza está en esa posición. La pieza `i` pertenece
 *   a la posición `i`, así que una pieza está correcta cuando pieces[pos] === pos.
 * - Una pieza correcta queda "bloqueada" (locked): ya no se puede mover.
 *
 * PuzzleBoard.vue solo dibuja este estado y emite eventos; toda la regla del
 * juego vive aquí y se puede probar con Vitest sin navegador.
 */
export function usePuzzle(initialCols: number, initialRows: number) {
  const cols = ref(initialCols)
  const rows = ref(initialRows)
  const pieces = ref<number[]>([])
  const selected = ref<number | null>(null)

  const total = computed(() => cols.value * rows.value)
  const correctCount = computed(
    () => pieces.value.filter((piece, pos) => piece === pos).length,
  )
  const isComplete = computed(
    () => total.value > 0 && correctCount.value === total.value,
  )

  function isLocked(pos: number): boolean {
    return pieces.value[pos] === pos
  }

  /** Baraja hasta que casi ninguna pieza nazca en su lugar (máx. 1). */
  function shuffle(): void {
    const n = total.value
    let next: number[] = []
    do {
      next = Array.from({ length: n }, (_, i) => i)
      // Fisher-Yates
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[next[i], next[j]] = [next[j]!, next[i]!]
      }
    } while (next.filter((piece, pos) => piece === pos).length > 1)
    pieces.value = next
    selected.value = null
  }

  function setSize(newCols: number, newRows: number): void {
    cols.value = newCols
    rows.value = newRows
    shuffle()
  }

  /**
   * Intercambia las piezas de dos posiciones.
   * Devuelve false si el movimiento no es válido (misma posición o alguna
   * de las dos piezas ya está bloqueada en su lugar correcto).
   */
  function swap(a: number, b: number): boolean {
    if (a === b) return false
    if (isLocked(a) || isLocked(b)) return false
    const next = [...pieces.value]
    ;[next[a], next[b]] = [next[b]!, next[a]!]
    pieces.value = next
    selected.value = null
    return true
  }

  /** Toque simple: primer toque selecciona, segundo toque intercambia. */
  function tap(pos: number): void {
    if (isLocked(pos)) return
    if (selected.value === null) {
      selected.value = pos
    } else if (selected.value === pos) {
      selected.value = null
    } else {
      swap(selected.value, pos)
    }
  }

  /** El líder completa el rompecabezas (cuando se acaba el tiempo). */
  function solve(): void {
    pieces.value = Array.from({ length: total.value }, (_, i) => i)
    selected.value = null
  }

  shuffle()

  return {
    cols,
    rows,
    pieces,
    selected,
    total,
    correctCount,
    isComplete,
    isLocked,
    shuffle,
    setSize,
    swap,
    tap,
    solve,
  }
}

export type UsePuzzle = ReturnType<typeof usePuzzle>
