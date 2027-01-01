/**
 * Relay en vivo de Adivina la escena (Cloudflare Worker + Durable Object).
 *
 * Cada código de sala es un Durable Object: la pantalla (host), los dos
 * teléfonos de equipo y el facilitador se conectan por WebSocket a
 *   wss://<relay>/room/<CODIGO>?role=host|azul|dorado|admin
 * El relay reenvía cada mensaje a los demás, registra qué dispositivos
 * están conectados (presencia) y guarda el último estado para quien
 * escanee tarde. No se persiste nada fuera de la memoria de la sala.
 */

const ROLES = new Set(['host', 'azul', 'dorado', 'admin'])

export class Room {
  constructor(state) {
    this.state = state
    this.latestState = null
  }

  async fetch(request) {
    const url = new URL(request.url)
    const role = url.searchParams.get('role')
    if (!ROLES.has(role)) return new Response('role inválido', { status: 400 })
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Se espera WebSocket', { status: 426 })
    }

    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)

    // Si otra pantalla ya usa este código, avísale a la nueva para que
    // genere un código distinto (varias iglesias jugando a la vez).
    if (role === 'host' && this.socketsByRole('host').length > 0) {
      server.accept()
      server.send(JSON.stringify({ type: 'room-taken' }))
      server.close(4001, 'room taken')
      return new Response(null, { status: 101, webSocket: client })
    }

    this.state.acceptWebSocket(server, [role])
    server.serializeAttachment({ role })
    if (this.latestState && role !== 'host') {
      server.send(JSON.stringify({ type: 'state', state: this.latestState }))
    }
    this.broadcastPresence()
    return new Response(null, { status: 101, webSocket: client })
  }

  socketsByRole(role) {
    return this.state.getWebSockets(role)
  }

  broadcastPresence() {
    const connected = {
      azul: this.socketsByRole('azul').length > 0,
      dorado: this.socketsByRole('dorado').length > 0,
      admin: this.socketsByRole('admin').length > 0,
    }
    const message = JSON.stringify({ type: 'presence', connected })
    for (const socket of this.state.getWebSockets()) {
      try {
        socket.send(message)
      } catch {
        // socket cerrado; se limpia solo
      }
    }
  }

  async webSocketMessage(socket, raw) {
    let message
    try {
      message = JSON.parse(raw)
    } catch {
      return
    }
    const role = socket.deserializeAttachment()?.role
    if (message.type === 'state' && role === 'host') {
      this.latestState = message.state
    }
    const text = typeof raw === 'string' ? raw : JSON.stringify(message)
    for (const other of this.state.getWebSockets()) {
      if (other === socket) continue
      try {
        other.send(text)
      } catch {
        // socket cerrado
      }
    }
  }

  async webSocketClose() {
    this.broadcastPresence()
  }

  async webSocketError() {
    this.broadcastPresence()
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const match = url.pathname.match(/^\/room\/([A-Za-z0-9]{4,16})$/)
    if (!match) {
      return new Response('Adivina la escena relay: usa /room/<CODIGO>?role=host|azul|dorado|admin', {
        status: 404,
      })
    }
    const id = env.ROOMS.idFromName(match[1].toUpperCase())
    return env.ROOMS.get(id).fetch(request)
  },
}
