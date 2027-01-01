# Adivina la escena — Rompecabezas bíblico

[![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-build-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-en%20vivo-222222?logo=githubpages&logoColor=white)](https://rtavare.github.io/adivina-la-escena/)

Juego bíblico interactivo en español para la **Sociedad de Jóvenes Adventistas**,
pensado para correr en pantalla grande (proyector o TV) y también en el teléfono.
Cada ronda es una ilustración de una escena bíblica cortada en piezas de
rompecabezas: los jóvenes la arman en pantalla y luego adivinan la historia,
los personajes y el mensaje.

**▶ Jugar en línea: https://rtavare.github.io/adivina-la-escena/**

## Cómo se juega

Dos equipos (Equipo Azul y Equipo Dorado, nombres editables) compiten en
6 rondas. En cada ronda las piezas aparecen mezcladas; se arman arrastrando
con el mouse o el dedo, o tocando dos piezas para intercambiarlas. Las piezas
que caen en su lugar correcto se bloquean con un borde dorado y una marca ✓.

Al completar la escena, los equipos responden en voz alta:

| Pregunta | Puntos |
| --- | ---: |
| ¿Qué escena es? | 100 |
| ¿Quiénes son los personajes? | 50 |
| ¿Cuál es el mensaje? | 50 |

El líder controla el juego desde la misma pantalla: temporizador de 3 minutos
por escena, pistas de texto una por una, vista previa de la imagen completa
(mantener presionado), botón para completar el rompecabezas si se acaba el
tiempo, revelar la respuesta con su referencia bíblica y asignar o quitar
puntos por equipo. Al final se anuncia el equipo ganador.

**Dificultades:** Fácil 3×3 (9 piezas) · Normal 4×3 (12 piezas) ·
Difícil 4×4 (16 piezas).

### 📱 QR en vivo: dos equipos + facilitador

Toca **📱 Teléfonos** en la barra superior y la pantalla muestra **tres
códigos QR**: uno por equipo y uno para el **facilitador (admin)**. El panel
registra en vivo qué dispositivos ya escanearon y están conectados.

- **Equipos (carrera, sin turnos):** un solo rompecabezas grande en la
  pantalla; cada teléfono muestra la cuadrícula de **números** y tocar dos
  números intercambia esas piezas en el tablero grande. Ambos equipos
  juegan a la vez dentro de los 3 minutos; cada pieza correcta se marca ✓
  en el teléfono y en pantalla con el color del equipo que la colocó, y
  gana quien más piezas correctas coloque (100 puntos automáticos). El
  teléfono vibra corto al seleccionar un número y largo al acertar
  (Android; iPhone no permite vibración web).
- **Facilitador:** su teléfono corre el juego sin tocar la computadora del
  proyector — empezar, iniciar/pausar el tiempo, pistas, mezclar, completar,
  revelar la respuesta, siguiente escena y asignar puntos. También ve la
  respuesta de la escena (solo él).

La conexión usa un relay propio en Cloudflare Workers (Durable Object por
sala, código en [`relay/`](relay/)); cada pantalla genera un código de sala
aleatorio de 8 caracteres y no se guardan datos del juego. Si un teléfono
falla, el tablero también se puede jugar tocando la pantalla.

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
  types.ts                 Tipos compartidos (Scene, Team, Difficulty…)
  data/
    scenes.ts              Las 6 escenas: respuesta, referencia y pistas
    sceneImages.ts         Ilustraciones incrustadas como data URI (ver nota)
  composables/
    usePuzzle.ts           Lógica del rompecabezas (barajar, intercambiar,
                           bloquear piezas correctas, progreso)
    useTimer.ts            Cuenta regresiva de 3 minutos
    useRemoteHost.ts       Sala del relay: presencia y mensajes de los teléfonos
  components/
    StartScreen.vue        Nombres de equipo y dificultad
    PuzzleBoard.vue        Tablero: piezas con background-position,
                           arrastrar (Pointer Events) y tocar para intercambiar
    Scoreboard.vue         Marcador y progreso de rondas
    GameTimer.vue          Temporizador visible y controles
    AnswerPanel.vue        Preguntas, respuesta y asignación de puntos
    FinalScreen.vue        Ganador, marcador final y jugar otra vez
    PhoneQrPanel.vue       Los tres QR: dos equipos + facilitador
    PhoneController.vue    Control del equipo: cuadrícula numerada
    AdminController.vue    Control del facilitador
  remote/
    protocol.ts            Mensajes pantalla ↔ teléfonos y código de sala
  assets/
    main.css               Tema global (variables, botones, tarjetas)
tests/
  usePuzzle.test.ts        Pruebas de la lógica del rompecabezas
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
