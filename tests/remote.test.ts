import { describe, expect, it } from 'vitest'

import {
  controllerUrl,
  hostPeerId,
  makeRoomCode,
  otherTeam,
  parseControllerParams,
} from '../src/remote/protocol'

describe('protocolo de control por teléfono', () => {
  it('genera códigos de sala legibles de 6 caracteres', () => {
    for (let i = 0; i < 50; i++) {
      expect(makeRoomCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/)
    }
  })

  it('construye la URL del control de cada equipo', () => {
    expect(controllerUrl('https://rtavare.github.io', '/adivina-la-escena/', 'K7PX2A', 'azul')).toBe(
      'https://rtavare.github.io/adivina-la-escena/?control=K7PX2A&team=azul',
    )
  })

  it('lee los parámetros del teléfono y rechaza la pantalla normal', () => {
    expect(parseControllerParams('?control=k7px2a&team=dorado')).toEqual({
      roomCode: 'K7PX2A',
      team: 'dorado',
    })
    expect(parseControllerParams('')).toBeNull()
    expect(parseControllerParams('?control=K7PX2A')).toBeNull()
    expect(parseControllerParams('?control=K7PX2A&team=verde')).toBeNull()
  })

  it('deriva el ID del host y alterna equipos', () => {
    expect(hostPeerId('K7PX2A')).toBe('adivina-la-escena-k7px2a-host')
    expect(otherTeam('azul')).toBe('dorado')
    expect(otherTeam('dorado')).toBe('azul')
  })
})
