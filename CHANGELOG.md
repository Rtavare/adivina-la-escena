# Changelog

Todos los cambios notables de este proyecto se registran aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [versionado semántico](https://semver.org/lang/es/).

## [2.2.0] - 2027-01-02

### Añadido

- **Duelo 1 contra 1 sin facilitador**: en la pantalla inicial se elige
  el modo. En el duelo solo entran dos jugadores (el tercero recibe el
  aviso de sala llena), el QR del facilitador no aparece, cualquiera de
  los dos empieza desde su teléfono cuando ambos están dentro, el
  temporizador arranca solo cada escena, y desde el teléfono se puede
  pedir pista, revelar, pasar de escena, terminar el juego (dos toques)
  y pedir revancha al final.

## [2.1.0] - 2027-01-02

### Añadido

- **Terminar juego** para el facilitador (y en la pantalla grande), con
  confirmación en dos toques para no tocarlo sin querer. Al terminar, la
  pantalla grande salta al podio final con «¡Juego terminado!» y cada
  teléfono recibe el aviso con su lugar y sus puntos, tabla final y
  vibración larga (Android). Quien escanee después ve que el juego ya
  terminó; el facilitador puede empezar otra partida desde su teléfono.

## [2.0.0] - 2027-01-01

### Cambiado

- **Modo individual estilo Kahoot** (reemplaza los dos equipos, que se
  volvía caótico compartiendo tablero): un solo QR grande para que cada
  joven entre con su nombre y arme **su propio rompecabezas** en su
  teléfono. Contador ✓ que sigue subiendo, vibración larga al acertar,
  nombre e ID guardados para reconectar como el mismo jugador.
- Puntos automáticos: +10 por pieza correcta, bono por completar
  (+50 y tiempo restante con tope), acumulados entre escenas, con podio
  final. La ronda termina por tiempo, por el botón Terminar ronda o
  cuando todos completaron.
- Pantalla grande: tabla de posiciones en vivo legible en TV de 100",
  vista de cómo va el líder y **modal de respuesta** que salta al centro
  con título, referencia, personajes y mensaje en letra enorme.
- El QR del **facilitador** sigue junto al de jugadores (solo para el
  líder): corre el juego desde su teléfono y ve la respuesta; el relay
  entrega ese estado solo a su teléfono (`admin-state`).

## [1.4.0] - 2027-01-01

- La conexión de teléfonos pasa a un relay propio en Cloudflare Workers
  (Durable Object por sala, `relay/`), tras verificar que el canal
  anterior no conectaba en teléfonos reales. El panel registra en vivo
  qué dispositivos están conectados; código de sala aleatorio de
  8 caracteres por pantalla.
- Vibración en el teléfono del equipo: corta al seleccionar un número,
  larga al colocar una pieza correcta (Android).

## [1.3.0] - 2027-01-01

- Un solo rompecabezas grande en la pantalla principal (antes dos tableros
  divididos que no se veían bien). Los teléfonos muestran la cuadrícula de
  números; cada pieza correcta se marca ✓ en el teléfono y en la pantalla
  con el color del equipo que la colocó, y gana quien más piezas correctas
  coloque dentro de los 3 minutos.

## [1.2.0] — 2027-01-01

### Cambiado

- Modo carrera: los dos equipos arman la misma escena a la vez, cada uno en
  su propio tablero numerado, dentro de los 3 minutos. Sin turnos: el
  primero en completar gana la escena; al acabarse el tiempo gana quien
  tenga más piezas correctas.
- La conexión de teléfonos pasa a un canal Realtime (Supabase broadcast +
  presence) tras verificar que WebRTC no conectaba de forma confiable; el
  panel QR registra en vivo qué dispositivos están conectados.

### Añadido

- QR de facilitador (admin): un tercer código para correr el juego desde el
  teléfono — empezar, tiempo, pistas, mezclar, completar, revelar, siguiente
  escena y puntos — viendo la respuesta solo el facilitador.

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
