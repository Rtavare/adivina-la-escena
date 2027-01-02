<script setup lang="ts">
import { ref, watch } from 'vue'
import QRCode from 'qrcode'

import type { PlayerState } from '../types'
import { adminUrl, joinUrl } from '../remote/protocol'

/**
 * Panel de entrada: QR grande de jugadores (todos escanean el mismo,
 * escriben su nombre y entran) y QR del facilitador, solo para el
 * líder. Aquí se ven en vivo los que ya entraron (chips), cuántos
 * teléfonos están conectados y si el facilitador ya está dentro.
 */
const props = defineProps<{
  roomCode: string
  players: PlayerState[]
  connectedPlayers: number
  adminConnected: boolean
  duel?: boolean
  error: string
}>()

const emit = defineEmits<{ close: [] }>()

const qr = ref('')
const adminQr = ref('')

watch(
  () => props.roomCode,
  async (code) => {
    if (!code) return
    const url = joinUrl(window.location.origin, window.location.pathname, code)
    qr.value = await QRCode.toDataURL(url, { width: 480, margin: 1 })
    const admin = adminUrl(window.location.origin, window.location.pathname, code)
    adminQr.value = await QRCode.toDataURL(admin, { width: 320, margin: 1 })
  },
  { immediate: true },
)
</script>

<template>
  <section class="qr-panel card" aria-label="Entrar al juego con el teléfono">
    <div class="qr-head">
      <h2>{{ duel ? '⚔️ Duelo 1 contra 1' : '📱 ¡Escaneen y entren a jugar!' }}</h2>
      <button type="button" class="btn btn-ghost" @click="emit('close')">Cerrar</button>
    </div>
    <p class="qr-how">
      <template v-if="duel">
        Los dos duelistas escanean este código y entran con su nombre. Sin
        facilitador: cuando estén los dos, cualquiera empieza desde su teléfono.
      </template>
      <template v-else>
        Un solo código para todos: escaneas, escribes tu nombre y tu teléfono
        se convierte en tu rompecabezas. ¡Cada quien arma el suyo!
      </template>
    </p>
    <p v-if="error" class="qr-error" role="alert">{{ error }}</p>

    <div class="qr-row" :class="{ single: duel }">
      <figure class="players-qr">
        <img v-if="qr" :src="qr" alt="Código QR para entrar al juego" />
        <figcaption>
          🙋 Jugadores · Código de sala: <strong>{{ roomCode }}</strong>
        </figcaption>
      </figure>
      <figure v-if="!duel" class="admin-qr">
        <img v-if="adminQr" :src="adminQr" alt="Código QR del facilitador" />
        <figcaption>
          🎛️ Facilitador
          <span class="admin-note">solo para el líder</span>
          <span class="status" :class="{ on: adminConnected }">
            {{ adminConnected ? '● Facilitador conectado ✓' : '○ Esperando al facilitador…' }}
          </span>
        </figcaption>
      </figure>
    </div>

    <p class="joined-count" aria-live="polite">
      <template v-if="duel">
        ⚔️ Duelistas dentro: {{ players.length }} de 2
        <span class="connected">· {{ connectedPlayers }} conectados ahora</span>
      </template>
      <template v-else-if="players.length > 0">
        🎉 {{ players.length }} {{ players.length === 1 ? 'jugador dentro' : 'jugadores dentro' }}
        <span class="connected">· {{ connectedPlayers }} conectados ahora</span>
      </template>
      <template v-else>Esperando a los primeros jugadores…</template>
    </p>
    <ul v-if="players.length > 0" class="chips" aria-label="Jugadores que ya entraron">
      <li v-for="player in players" :key="player.id" class="chip">● {{ player.name }}</li>
    </ul>
  </section>
</template>

<style scoped>
.qr-panel {
  max-width: 1180px;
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
  font-size: clamp(1.5rem, 3.8vw, 2.3rem);
}

.qr-how {
  max-width: 680px;
  margin: 0.6rem auto 1.1rem;
  font-size: clamp(1.05rem, 2.6vw, 1.3rem);
  line-height: 1.55;
  color: var(--muted);
  font-weight: 600;
}

.qr-error {
  color: #ffb3b3;
  font-weight: 800;
}

.qr-row.single {
  grid-template-columns: minmax(0, 1fr);
  max-width: 560px;
}

.qr-row {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 1.1rem;
  align-items: stretch;
  max-width: 980px;
  margin-inline: auto;
}

@media (max-width: 760px) {
  .qr-row {
    grid-template-columns: 1fr;
  }
}

figure {
  margin: 0;
  padding: 1.1rem;
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.06);
  border: 3px solid var(--gold);
}

figure.players-qr img {
  width: min(100%, 440px);
}

figure.admin-qr {
  border-color: #7ee2a0;
  background: rgba(126, 226, 160, 0.07);
}

figure.admin-qr img {
  width: min(100%, 300px);
  aspect-ratio: 1;
  border-radius: 10px;
  background: #fff;
}

.admin-note {
  display: block;
  font-size: 0.85em;
  color: #7ee2a0;
}

.status {
  display: block;
  margin-top: 0.3rem;
  font-size: 0.95em;
  font-weight: 800;
  color: var(--muted);
}

.status.on {
  color: #7ee2a0;
}

figure img {
  aspect-ratio: 1;
  border-radius: 10px;
  background: #fff;
}

figcaption {
  margin-top: 0.7rem;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--muted);
  letter-spacing: 0.06em;
}

figcaption strong {
  color: var(--gold-light);
}

.joined-count {
  margin: 1.1rem 0 0.6rem;
  font-size: clamp(1.15rem, 3vw, 1.5rem);
  font-weight: 900;
  color: #7ee2a0;
}

.joined-count .connected {
  color: var(--muted);
  font-size: 0.8em;
}

.chips {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
}

.chip {
  padding: 0.4rem 0.95rem;
  border-radius: 999px;
  border: 2px solid rgba(126, 226, 160, 0.55);
  background: rgba(126, 226, 160, 0.12);
  font-weight: 800;
  font-size: 1.1rem;
}

/* Pantalla de 100": QR enorme para escanear desde las sillas. */
@media (min-width: 1400px) {
  .qr-panel {
    max-width: 1300px;
  }

  .qr-row {
    max-width: 1180px;
  }

  figure.players-qr img {
    width: min(100%, 540px);
  }

  figure.admin-qr img {
    width: min(100%, 380px);
  }
}
</style>
