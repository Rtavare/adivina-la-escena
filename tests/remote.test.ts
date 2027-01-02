import { describe, expect, it } from 'vitest'

import {
  adminUrl,
  joinUrl,
  makeRoomCode,
  parseControllerParams,
} from '../src/remote/protocol'

describe('protocolo de jugadores por teléfono', () => {
  it('genera códigos de sala legibles de 8 caracteres', () => {
    for (let i = 0; i < 50; i++) {
      expect(makeRoomCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/)
    }
  })

  it('construye la URL del único QR de entrada', () => {
    expect(joinUrl('https://rtavare.github.io', '/adivina-la-escena/', 'K7PX2A9B')).toBe(
      'https://rtavare.github.io/adivina-la-escena/?join=K7PX2A9B',
    )
  })

  it('lee el QR de jugador y rechaza la pantalla normal', () => {
    expect(parseControllerParams('?join=k7px2a9b')).toEqual({
      roomCode: 'K7PX2A9B',
      role: 'player',
    })
    expect(parseControllerParams('')).toBeNull()
    expect(parseControllerParams('?join=')).toBeNull()
  })

  it('construye la URL del QR del facilitador', () => {
    expect(adminUrl('https://rtavare.github.io', '/adivina-la-escena/', 'K7PX2A9B')).toBe(
      'https://rtavare.github.io/adivina-la-escena/?control=K7PX2A9B&team=admin',
    )
  })

  it('enlaces viejos: equipo entra como jugador', () => {
    expect(parseControllerParams('?control=K7PX2A9B&team=admin')).toEqual({
      roomCode: 'K7PX2A9B',
      role: 'admin',
    })
    expect(parseControllerParams('?control=K7PX2A9B&team=azul')).toEqual({
      roomCode: 'K7PX2A9B',
      role: 'player',
    })
    expect(parseControllerParams('?control=K7PX2A9B&team=verde')).toBeNull()
    expect(parseControllerParams('?control=K7PX2A9B')).toBeNull()
  })
})
