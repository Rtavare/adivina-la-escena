# Contribuir a Adivina la escena

Gracias por querer mejorar el juego. Es un proyecto pequeño y con un propósito
claro: que los jóvenes armen escenas bíblicas en pantalla y aprendan la
historia, los personajes y el mensaje.

## Antes de empezar

- Requiere Node.js 20+ (ver `.nvmrc`) y npm.
- Instala y verifica que todo pasa antes de tocar código:

```bash
npm install
npm test
npm run build
```

## Cómo proponer un cambio

1. Abre un *issue* describiendo la idea o el problema. Para una escena nueva,
   incluye la referencia bíblica y por qué funciona bien como rompecabezas.
2. Haz el cambio en una rama descriptiva (`escena-jose`, `fix-temporizador`).
3. Verifica: `npm test` y `npm run build` deben pasar. Si tocas la lógica del
   rompecabezas, añade o actualiza pruebas en `tests/`.
4. Abre el *pull request* explicando qué cambia y cómo lo probaste. Si cambia
   la pantalla, incluye una captura.

## Añadir una escena

1. Genera o consigue una ilustración de la escena, sin texto ni marcas de agua,
   en formato horizontal.
2. Conviértela a WebP 1024×768 (calidad ~72), codifícala en base64 y añádela
   a `src/data/sceneImages.ts` siguiendo el patrón existente. El encabezado de
   ese archivo explica por qué las imágenes van incrustadas.
3. Añade el objeto de la escena en `src/data/scenes.ts`: título, referencia,
   personajes, mensaje y 6 pistas que **no** digan el nombre de la escena.
4. Juega la ronda completa en Fácil y en Difícil antes de enviarla.

## Estilo

- TypeScript estricto; nada de `any` sin justificar.
- La lógica va en composables (`src/composables/`), los componentes solo
  dibujan y emiten eventos.
- Textos de la interfaz en español, claros para jóvenes.
- Respeta el tema azul marino/dorado y el tamaño grande de letra: el juego se
  proyecta en pantalla, no se lee de cerca.
