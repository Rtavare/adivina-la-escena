<script setup lang="ts">
import { ref, watch } from 'vue'
import QRCode from 'qrcode'

import type { Team } from '../types'
import type { ControllerRole } from '../remote/protocol'
import { controllerUrl } from '../remote/protocol'

/**
 * Panel con los dos QR: cada equipo escanea el suyo y su teléfono se
 * convierte en su control. Los números del teléfono corresponden a las
 * posiciones numeradas del rompecabezas en pantalla.
 */
const props = defineProps<{
  roomCode: string
  connected: Record<ControllerRole, boolean>
  teams: Team[]
  error: string
}>()

const emit = defineEmits<{ close: [] }>()

const qr = ref<Record<ControllerRole, string>>({ azul: '', dorado: '', admin: '' })

watch(
  () => props.roomCode,
  async (code) => {
    if (!code) return
    for (const team of ['azul', 'dorado', 'admin'] as ControllerRole[]) {
      const url = controllerUrl(window.location.origin, window.location.pathname, code, team)
      qr.value[team] = await QRCode.toDataURL(url, { width: 320, margin: 1 })
    }
  },
  { immediate: true },
)

function teamName(id: ControllerRole): string {
  if (id === 'admin') return '🎛️ Facilitador (admin)'
  return props.teams.find((t) => t.id === id)?.name ?? id
}
</script>

<template>
  <section class="qr-panel card" aria-label="Conectar teléfonos por equipo">
    <div class="qr-head">
      <h2>📱 Teléfonos: dos equipos + facilitador</h2>
      <button type="button" class="btn btn-ghost" @click="emit('close')">Cerrar</button>
    </div>
    <p class="qr-how">
      Cada equipo escanea <strong>su</strong> código y arma su tablero a la vez: tocan dos
      números en el teléfono y esas piezas se intercambian en pantalla. El primero en
      completar dentro de los 3 minutos gana. El código del
      <strong>facilitador</strong> es solo para quien corre el juego: tiempo, pistas,
      revelar y puntos desde su teléfono.
    </p>
    <p v-if="error" class="qr-error" role="alert">{{ error }}</p>

    <div class="qr-grid">
      <figure v-for="team in (['azul', 'admin', 'dorado'] as ControllerRole[])" :key="team" :class="team">
        <img v-if="qr[team]" :src="qr[team]" :alt="`Código QR para ${teamName(team)}`" />
        <figcaption>
          <strong>{{ teamName(team) }}</strong>
          <span class="status" :class="{ on: connected[team] }">
            {{ connected[team] ? '● Teléfono conectado' : '○ Esperando escaneo…' }}
          </span>
        </figcaption>
      </figure>
    </div>

    <p class="qr-code">
      Código de sala: <strong>{{ roomCode }}</strong>
    </p>
  </section>
</template>

<style scoped>
.qr-panel {
  max-width: 980px;
  margin: 1rem auto;
  text-align: center;
}

.qr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.qr-head h2 {
  margin: 0;
  color: var(--gold-light);
  font-size: clamp(1.4rem, 3.5vw, 2rem);
}

.qr-how {
  max-width: 680px;
  margin: 0.6rem auto 1.2rem;
  font-size: clamp(1rem, 2.4vw, 1.15rem);
  line-height: 1.55;
  color: var(--muted);
  font-weight: 600;
}

.qr-error {
  color: #ffb3b3;
  font-weight: 800;
}

.qr-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
}

@media (max-width: 900px) {
  .qr-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .qr-grid {
    grid-template-columns: 1fr;
  }
}

figure {
  margin: 0;
  padding: 1rem;
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.06);
  border: 3px solid var(--line);
}

figure.azul {
  border-color: var(--blue);
}

figure.dorado {
  border-color: var(--gold);
}

figure.admin {
  border-color: #7ee2a0;
  background: rgba(126, 226, 160, 0.08);
}

figure img {
  width: min(100%, 300px);
  aspect-ratio: 1;
  border-radius: 10px;
  background: #fff;
}

figcaption {
  display: grid;
  gap: 0.25rem;
  margin-top: 0.7rem;
  font-size: 1.25rem;
}

.status {
  font-size: 1rem;
  font-weight: 700;
  color: var(--muted);
}

.status.on {
  color: #7ee2a0;
}

.qr-code {
  margin: 1rem 0 0;
  font-size: 1.1rem;
  color: var(--muted);
  font-weight: 700;
  letter-spacing: 0.06em;
}

.qr-code strong {
  color: var(--gold-light);
}

/* Pantalla de 100": QR grandes para escanear desde las sillas. */
@media (min-width: 1400px) {
  .qr-panel {
    max-width: 1500px;
  }

  figure img {
    width: min(100%, 460px);
  }
}
</style>
