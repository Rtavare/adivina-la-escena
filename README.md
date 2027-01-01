# Adivina la escena — Rompecabezas bíblico

Juego bíblico interactivo en español para la **Sociedad de Jóvenes**, pensado
para correr en pantalla grande (proyector o TV) y también en el teléfono.

**Jugar en línea:** https://rtavare.github.io/adivina-la-escena/

## Cómo se juega

Dos equipos (Equipo Azul y Equipo Dorado, nombres editables) compiten en
6 rondas. En cada ronda aparece una ilustración de una escena bíblica cortada
en piezas de rompecabezas mezcladas. Los jóvenes arman la escena arrastrando
las piezas o tocando dos piezas para intercambiarlas; las piezas correctas se
bloquean con un borde dorado.

Al completar la escena, los equipos responden:

- **¿Qué escena es?** — 100 puntos
- **¿Quiénes son los personajes?** — 50 puntos
- **¿Cuál es el mensaje?** — 50 puntos

El líder controla el juego: temporizador de 3 minutos por escena, pistas de
texto una por una, vista previa de la imagen, revelar la respuesta con su
referencia bíblica y asignar o quitar puntos por equipo. Al final se anuncia
el equipo ganador.

Dificultades: **Fácil 3×3 · Normal 4×3 · Difícil 4×4**.
Atajos de teclado: **Espacio** = temporizador, **R** = revelar respuesta,
**N** = siguiente escena.

## Las 6 escenas

1. El paralítico sanado — Marcos 2:1-12
2. Los tres jóvenes en el horno de fuego — Daniel 3:25
3. Zaqueo — Lucas 19:1-10
4. Pablo y Silas en la cárcel — Hechos 16:25-34
5. Jesús calma la tempestad — Marcos 4:35-41
6. La mujer del flujo de sangre — Marcos 5:25-34

## Correr el proyecto localmente

Requiere Node.js 20+ y npm.

```bash
npm install     # instala dependencias
npm run dev     # servidor de desarrollo (Vite)
npm test        # pruebas unitarias (Vitest)
npm run build   # chequeo de tipos (vue-tsc) + build de producción en dist/
npm run preview # sirve el build localmente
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
    scenes.ts              Las 6 escenas: imagen, respuesta y pistas
  composables/
    usePuzzle.ts           Lógica del rompecabezas (barajar, intercambiar,
                           bloquear piezas correctas, progreso)
    useTimer.ts            Cuenta regresiva de 3 minutos
  components/
    StartScreen.vue        Nombres de equipo y dificultad
    PuzzleBoard.vue        Tablero: piezas con background-position,
                           arrastrar (Pointer Events) y tocar para intercambiar
    Scoreboard.vue         Marcador y progreso de rondas
    GameTimer.vue          Temporizador visible y controles
    AnswerPanel.vue        Preguntas, respuesta y asignación de puntos
    FinalScreen.vue        Ganador, marcador final y jugar otra vez
  assets/
    main.css               Tema global (variables, botones, tarjetas)
    scenes/                Ilustraciones de las 6 escenas (.webp)
tests/
  usePuzzle.test.ts        Pruebas de la lógica del rompecabezas
```

La idea clave: **la lógica vive en los composables y los componentes solo
dibujan**. `usePuzzle` no sabe nada de HTML, por eso se puede probar con
Vitest sin navegador; `PuzzleBoard` no sabe las reglas, solo emite eventos
(`tap`, `swap`) que `App.vue` conecta con el composable.

Para añadir una escena nueva: guarda la ilustración (sin texto) en
`src/assets/scenes/`, impórtala en `src/data/scenes.ts` y añade un objeto a
la lista `SCENES`. El juego se adapta solo.

## Publicar en GitHub Pages

El repo incluye `.github/workflows/deploy.yml`: cada push a `main` corre las
pruebas, compila con Vite y publica `dist/` usando las acciones oficiales de
GitHub Pages. Solo hay que activar una vez en GitHub:
**Settings → Pages → Source: GitHub Actions**.

Nota importante: `vite.config.ts` define `base: '/adivina-la-escena/'`, la
ruta del repo en Pages. Sin ese `base`, los archivos del build apuntan a la
raíz del dominio y la página publicada carga en blanco.

---

Hecho por **Ricardo Tavarez** para la Sociedad de Jóvenes Adventistas.
