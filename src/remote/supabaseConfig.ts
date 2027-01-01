/**
 * Conexión Realtime para los teléfonos (broadcast + presence).
 *
 * Reutiliza el proyecto Supabase de la iglesia (el mismo de la app de
 * elecciones) solo como canal de mensajes en vivo: no se guardan datos del
 * juego en ninguna tabla. La clave anon es pública por diseño; el código de
 * sala de 6 caracteres es lo que separa una partida de otra.
 */
export const SUPABASE_URL = 'https://zhkpugpkjtqxirwosdfu.supabase.co'
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpoa3B1Z3BranRxeGlyd29zZGZ1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1ODY4NjksImV4cCI6MjEwODE2Mjg2OX0.xHg9GWRyvjI2M3tagGHQIzkKi8tTtkuyvPgykytH0pY'

export function roomChannel(roomCode: string): string {
  return `adivina-la-escena-${roomCode.toLowerCase()}`
}
