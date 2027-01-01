# Changelog

Todos los cambios notables de este proyecto se registran aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [versionado semántico](https://semver.org/lang/es/).

## [1.1.0] — 2027-01-01

### Añadido

- Control por teléfono con QR en vivo: un código QR por equipo convierte
  cada teléfono en el control de su equipo. Las posiciones del rompecabezas
  llevan números en pantalla y el teléfono muestra la misma cuadrícula
  numerada; tocar dos números intercambia esas piezas. Turnos alternos,
  pasar turno y posiciones correctas bloqueadas. Conexión directa WebRTC
  (PeerJS), sin cuentas ni servidor propio.
- Licencia MIT: otras iglesias pueden reutilizar el juego.
- Interfaz para pantalla de 100": en 1920×1080+ el tablero ocupa casi todo
  el alto con los controles en columna derecha, tipografía escalada y sin
  scroll; los QR se muestran grandes para escanear desde las sillas.

## [1.0.0] — 2027-01-01

### Añadido

- Juego completo en pantalla para la Sociedad de Jóvenes: 6 escenas bíblicas
  ilustradas como rompecabezas que se arman arrastrando o tocando piezas.
- Dos equipos con nombres editables, marcador siempre visible y puntos por
  escena (100), personajes (50) y mensaje (50), con opción de quitar puntos.
- Dificultades Fácil 3×3, Normal 4×3 y Difícil 4×4; temporizador de
  3 minutos por escena con sonido opcional.
- Pistas de texto una por una, vista previa de la imagen, botón para completar
  y revelar la respuesta con referencia bíblica.
- Pantalla completa, modo Pantalla grande y atajos de teclado
  (Espacio, R, N).
- Publicado en GitHub Pages:
  https://rtavare.github.io/adivina-la-escena/
