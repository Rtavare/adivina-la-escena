<script setup lang="ts">
import { ref } from 'vue'

/**
 * Tablero del rompecabezas.
 *
 * Cada pieza es un <button> con la imagen de fondo recortada por
 * background-position: la pieza `i` muestra el pedazo de la ilustración que
 * le toca según su fila/columna correcta. Al armarse, las piezas forman la
 * escena completa sin costuras (la clase .solved quita los espacios).
 *
 * Interacción (Pointer Events, funciona con mouse, dedo y proyector):
 * - Arrastrar una pieza sobre otra = intercambiar.
 * - Tocar una pieza y luego otra = intercambiar.
 * - Las piezas correctas llegan bloqueadas (locked) y no se mueven.
 */
const props = defineProps<{
  image: string
  pieces: number[]
  cols: number
  rows: number
  selected: number | null
  peeking: boolean
  solved: boolean
  /** Muestra el número de cada posición (para jugar desde los teléfonos). */
  showNumbers?: boolean
  /** Equipo que colocó cada pieza correcta: tiñe el ✓ de su color. */
  lockedBy?: (string | null)[]
}>()

const emit = defineEmits<{
  tap: [pos: number]
  swap: [a: number, b: number]
}>()

function isLocked(pos: number): boolean {
  return props.pieces[pos] === pos
}

/** Estilo de fondo para la pieza que está en la posición `pos`. */
function pieceStyle(pos: number): Record<string, string> {
  const piece = props.pieces[pos]!
  const col = piece % props.cols
  const row = Math.floor(piece / props.cols)
  const x = props.cols > 1 ? (col / (props.cols - 1)) * 100 : 0
  const y = props.rows > 1 ? (row / (props.rows - 1)) * 100 : 0
  return {
    backgroundImage: `url(${props.image})`,
    backgroundSize: `${props.cols * 100}% ${props.rows * 100}%`,
    backgroundPosition: `${x}% ${y}%`,
  }
}

// --- Arrastrar con Pointer Events -------------------------------------------
const dragPos = ref<number | null>(null)
const dragOffset = ref({ x: 0, y: 0 })
let startX = 0
let startY = 0
let moved = false

function onPointerDown(event: PointerEvent, pos: number): void {
  if (isLocked(pos) || props.solved) return
  dragPos.value = pos
  startX = event.clientX
  startY = event.clientY
  moved = false
  dragOffset.value = { x: 0, y: 0 }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent): void {
  if (dragPos.value === null) return
  const dx = event.clientX - startX
  const dy = event.clientY - startY
  if (Math.hypot(dx, dy) > 8) moved = true
  if (moved) dragOffset.value = { x: dx, y: dy }
}

function onPointerUp(event: PointerEvent, pos: number): void {
  if (dragPos.value === null) return
  const from = dragPos.value
  dragPos.value = null
  dragOffset.value = { x: 0, y: 0 }
  if (!moved) {
    emit('tap', pos)
    return
  }
  // ¿Sobre qué pieza soltó? La pieza arrastrada tiene pointer-events: none
  // mientras se mueve, así elementFromPoint ve la pieza de abajo.
  const el = document.elementFromPoint(event.clientX, event.clientY)
  const target = el?.closest<HTMLElement>('[data-pos]')
  if (target) {
    const to = Number(target.dataset.pos)
    if (!Number.isNaN(to)) emit('swap', from, to)
  }
}

function onPointerCancel(): void {
  dragPos.value = null
  dragOffset.value = { x: 0, y: 0 }
}
</script>

<template>
  <div
    class="board"
    :class="{ solved }"
    :style="{
      gridTemplateColumns: `repeat(${cols}, 1fr)`,
      gridTemplateRows: `repeat(${rows}, 1fr)`,
    }"
    role="group"
    aria-label="Rompecabezas de la escena bíblica"
  >
    <button
      v-for="pos in pieces.length"
      :key="pos - 1"
      type="button"
      class="piece"
      :class="{
        locked: isLocked(pos - 1),
        'locked-azul': isLocked(pos - 1) && lockedBy?.[pos - 1] === 'azul',
        'locked-dorado': isLocked(pos - 1) && lockedBy?.[pos - 1] === 'dorado',
        selected: selected === pos - 1,
        dragging: dragPos === pos - 1,
      }"
      :data-pos="pos - 1"
      :style="{
        ...pieceStyle(pos - 1),
        transform:
          dragPos === pos - 1
            ? `translate(${dragOffset.x}px, ${dragOffset.y}px) scale(1.04)`
            : undefined,
      }"
      :aria-label="
        isLocked(pos - 1)
          ? `Pieza ${pos} en su lugar correcto`
          : `Pieza ${pos}, toca o arrastra para moverla`
      "
      @pointerdown="onPointerDown($event, pos - 1)"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp($event, pos - 1)"
      @pointercancel="onPointerCancel"
    >
      <span v-if="showNumbers && !solved" class="pos-number" aria-hidden="true">{{ pos }}</span>
      <span
        v-if="isLocked(pos - 1) && !solved"
        class="check"
        :class="lockedBy?.[pos - 1] ?? ''"
        aria-hidden="true"
      >✓</span>
    </button>

    <!-- Vista previa mientras el líder mantiene presionado "Ver imagen" -->
    <img
      v-if="peeking"
      class="peek"
      :src="image"
      alt="Vista previa de la escena completa"
      draggable="false"
    />
  </div>
</template>

<style scoped>
.board {
  position: relative;
  display: grid;
  gap: 4px;
  width: min(100%, calc((100dvh - 400px) * 4 / 3));
  max-width: 980px;
  aspect-ratio: 4 / 3;
  margin-inline: auto;
  padding: 6px;
  background: var(--navy-800);
  border: 3px solid var(--gold);
  border-radius: var(--radius);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

.board.solved {
  gap: 0;
  padding: 0;
  overflow: hidden;
}

.piece {
  position: relative;
  border: 0;
  border-radius: 6px;
  background-repeat: no-repeat;
  cursor: grab;
  padding: 0;
  min-height: 0;
  transition: box-shadow 0.15s ease, outline-color 0.15s ease;
  outline: 3px solid transparent;
  outline-offset: -3px;
}

.board.solved .piece {
  border-radius: 0;
  cursor: default;
  transition: none;
}

.piece.selected {
  outline-color: var(--gold-light);
  box-shadow: inset 0 0 0 3px var(--gold-light), 0 0 18px rgba(245, 179, 1, 0.65);
  z-index: 2;
}

.piece.locked {
  outline-color: rgba(245, 179, 1, 0.85);
  cursor: default;
}

.board.solved .piece.locked {
  outline-color: transparent;
}

.piece.locked-azul {
  outline-color: #4f9cff;
  box-shadow: inset 0 0 0 3px #4f9cff;
}

.piece.locked-dorado {
  outline-color: var(--gold);
  box-shadow: inset 0 0 0 3px var(--gold);
}

.board.solved .piece.locked-azul,
.board.solved .piece.locked-dorado {
  outline-color: transparent;
  box-shadow: none;
}

.piece.dragging {
  z-index: 5;
  pointer-events: none;
  cursor: grabbing;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.55);
  outline-color: var(--white);
}

.pos-number {
  position: absolute;
  top: 4px;
  left: 4px;
  display: grid;
  place-items: center;
  min-width: 2.4rem;
  height: 2.4rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: rgba(5, 15, 38, 0.88);
  border: 2px solid var(--gold);
  color: var(--gold-light);
  font-weight: 900;
  font-size: 1.45rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}

.check {
  position: absolute;
  top: 4px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  background: var(--gold);
  color: var(--ink);
  font-weight: 900;
  font-size: 0.95rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}

.check.azul {
  background: #2f7fe0;
  color: var(--white);
}

.check.dorado {
  background: var(--gold);
  color: var(--ink);
}

.peek {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: calc(var(--radius) - 3px);
  z-index: 10;
  pointer-events: none;
}
</style>
