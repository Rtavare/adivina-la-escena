# Adivina la escena — Rompecabezas bíblico

[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-build-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-en%20vivo-222222?logo=githubpages&logoColor=white)](https://rtavare.github.io/adivina-la-escena/)

Juego bíblico interactivo en español para la **Sociedad de Jóvenes Adventistas**,
estilo Kahoot: la pantalla grande (proyector o TV) muestra un QR, cada joven
entra desde su teléfono con su nombre y arma **su propio rompecabezas** de una
escena bíblica mientras la tabla de posiciones se mueve en vivo. Al final se
adivina la historia, los personajes y el mensaje.

**▶ Jugar en línea: https://rtavare.github.io/adivina-la-escena/**

## Cómo se juega

Cada jugador juega **individual**, desde su teléfono, en 6 escenas. La
pantalla grande muestra **dos QR**: el grande de **jugadores** (todos
escanean el mismo, escriben su nombre y entran) y el del **facilitador**
(solo para el líder, que corre el juego desde su teléfono y ve la respuesta).

- **Jugador:** su rompecabezas completo vive en su teléfono. Toca dos piezas
  (o arrastra una) para intercambiarlas; cada pieza correcta se bloquea con
  ✓, su contador sigue subiendo y el teléfono vibra largo al acertar
  (Android; iPhone no permite vibración web). Si se desconecta, vuelve como
  el mismo jugador con su tablero y sus puntos.
- **Puntos:** **+10** por pieza correcta; al completar, bono de **+50** más
  1 punto por segundo restante (tope 90). Los puntos se acumulan entre
  escenas y al final hay podio.
- **Ronda:** 3 minutos por escena. Termina al acabarse el tiempo, cuando el
  líder toca **Terminar ronda** o cuando todos completaron. Gana quien más
  piezas correctas colocó.
- **Pantalla grande:** tabla de posiciones en vivo (lugar, nombre, contador
  ✓ con barra y puntos), temporizador, pistas y una vista de cómo va el
  líder. Al revelar, la respuesta salta en un modal grande y legible desde
  el fondo del salón.
- **Duelo 1 contra 1:** modo sin facilitador para dos jugadores. Solo
  entran dos; cualquiera empieza desde su teléfono, el tiempo arranca
  solo, y pista/revelar/siguiente/terminar/revancha se tocan en el
  teléfono.
- **Facilitador:** solo él empieza el juego (los jugadores esperan en la
  sala); también inicia/pausa/reinicia el tiempo, da pistas, termina la
  ronda, revela, pasa de escena, reinicia y **termina el juego** cuando
  quiera (confirmación en dos toques): la pantalla grande salta al podio
  final y cada teléfono recibe el aviso «¡Juego terminado!» con su lugar
  y sus puntos. Ve la respuesta solo él (el relay entrega ese estado solo
  a su teléfono).

**Dificultades:** Fácil 3×3 (9 piezas) · Normal 4×3 (12 piezas) ·
Difícil 4×4 (16 piezas). Cada jugador recibe una mezcla distinta, sin
ninguna pieza en su lugar: todos arrancan con el contador en 0.

La conexión usa un relay propio en Cloudflare Workers (Durable Object por
sala, código en [`relay/`](relay/)); cada pantalla genera un código de sala
aleatorio de 8 caracteres y no se guardan datos del juego. Entrar a mitad
de ronda también vale: mezcla fresca y a jugar.

**Atajos de teclado:** `Espacio` = temporizador · `R` = revelar respuesta ·
`N` = siguiente escena. También incluye botones de pantalla completa y modo
**Pantalla grande** para proyectar.

> **Consejo para el líder:** en un programa de jóvenes de una hora, juega
> 3 escenas en Fácil en vez de apurar las 6. La guía completa está en
> [`docs/guia-del-lider.md`](docs/guia-del-lider.md).

## Las 6 escenas

1. El paralítico sanado — Marcos 2:1-12
2. Los tres jóvenes en el horno de fuego — Daniel 3:25
3. Zaqueo — Lucas 19:1-10
4. Pablo y Silas en la cárcel — Hechos 16:25-34
5. Jesús calma la tempestad — Marcos 4:35-41
6. La mujer del flujo de sangre — Marcos 5:25-34

## Correr el proyecto localmente

Requiere Node.js 20+ (ver `.nvmrc`) y npm.

```bash
npm install       # instala dependencias
npm run dev       # servidor de desarrollo (Vite)
npm test          # pruebas unitarias (Vitest)
npm run typecheck # chequeo de tipos (vue-tsc, modo estricto)
npm run build     # chequeo de tipos + build de producción en dist/
npm run preview   # sirve el build localmente
```

## Arquitectura (para explorar y aprender)

Stack: **Vue 3 (`<script setup>`) + TypeScript estricto + Vite**. Sin
Bootstrap ni Tailwind: CSS propio con variables de tema azul marino/dorado.

```
src/
  App.vue                  Orquestador: máquina de fases del juego
                           (inicio → jugando → completada → revelada → final)
  types.ts                 Tipos compartidos (Scene, PlayerState, Difficulty…)
  data/
    scenes.ts              Las 6 escenas: respuesta, referencia y pistas
    sceneImages.ts         Ilustraciones incrustadas como data URI (ver nota)
  game/
    players.ts             Lógica pura individual: barajar sin piezas en su
                           lugar, puntos, bonos y tabla de posiciones
  composables/
    usePuzzle.ts           Lógica del rompecabezas (barajar, intercambiar,
                           bloquear piezas correctas, progreso)
    useTimer.ts            Cuenta regresiva de 3 minutos
    useRemoteHost.ts       Sala del relay: presencia y mensajes de los teléfonos
  components/
    StartScreen.vue        QR de entrada, instrucciones y dificultad
    PuzzleBoard.vue        Tablero: piezas con background-position,
                           arrastrar (Pointer Events) y tocar para intercambiar
    Leaderboard.vue        Tabla de posiciones en vivo (pantalla y teléfonos)
    Scoreboard.vue         Ronda, jugadores dentro y líder actual
    GameTimer.vue          Temporizador visible y controles
    FinalScreen.vue        Podio final y jugar otra vez
    PhoneQrPanel.vue       QR de jugadores + QR del facilitador y quién entró
    PhoneController.vue    Teléfono del jugador: nombre, su rompecabezas,
                           contador ✓, puntos y su lugar
    AdminController.vue    Teléfono del facilitador: corre el juego y ve
                           la respuesta y la tabla
  remote/
    protocol.ts            Mensajes pantalla ↔ teléfonos y código de sala
  assets/
    main.css               Tema global (variables, botones, tarjetas)
tests/
  usePuzzle.test.ts        Pruebas de la lógica del rompecabezas
  players.test.ts          Puntos, bonos y tabla de posiciones
  remote.test.ts           QR de entrada, facilitador y código de sala
docs/
  guia-del-lider.md        Cómo correr el juego en la Sociedad de Jóvenes
```

La idea clave: **la lógica vive en los composables y los componentes solo
dibujan**. `usePuzzle` no sabe nada de HTML, por eso se puede probar con
Vitest sin navegador; `PuzzleBoard` no sabe las reglas, solo emite eventos
(`tap`, `swap`) que `App.vue` conecta con el composable.

### Nota sobre las imágenes

Las ilustraciones viven incrustadas como data URI en
`src/data/sceneImages.ts` (WebP 1024×768 en base64) en vez de archivos
`.webp` importados. La razón: este repo se sube con una herramienta que solo
acepta archivos de texto, así que incrustarlas permite publicar el proyecto
completo sin pasos manuales. El archivo lo explica en su encabezado, junto
con cómo regenerarlo.

Para añadir una escena nueva: genera la ilustración (sin texto), añádela a
`sceneImages.ts`, impórtala en `scenes.ts` y agrega un objeto a la lista
`SCENES`. El juego se adapta solo al número de escenas.

## Publicar en GitHub Pages

El sitio en vivo se sirve desde la rama **`gh-pages`** (el build de
producción en la raíz de esa rama), configurado en
**Settings → Pages → Deploy from a branch → `gh-pages` / (root)**.

Para actualizar el sitio después de un cambio:

```bash
npm test && npm run build   # genera dist/
# luego se publica el contenido de dist/ en la rama gh-pages
```

Nota importante: `vite.config.ts` define `base: '/adivina-la-escena/'`, la
ruta del repo en Pages. Sin ese `base`, los archivos del build apuntan a la
raíz del dominio y la página publicada carga en blanco.

## Contribuir

¿Una escena nueva, una corrección o una idea? Lee
[`CONTRIBUTING.md`](CONTRIBUTING.md). Los cambios se registran en
[`CHANGELOG.md`](CHANGELOG.md).

---

## Licencia

[MIT](LICENSE) — otras iglesias y ministerios pueden usar, copiar y adaptar
el juego libremente, conservando el aviso de copyright.

Hecho por **Ricardo Tavarez** para la Sociedad de Jóvenes Adventistas.
Parte de una serie de juegos bíblicos en pantalla junto a
[BLM — Biblical Leadership Match](https://github.com/Rtavare/BLM).
