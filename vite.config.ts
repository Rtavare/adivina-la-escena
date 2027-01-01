import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base: la ruta del repo en GitHub Pages (rtavare.github.io/adivina-la-escena/).
// Sin este base, los assets del build apuntan a la raíz del dominio y la
// página publicada carga en blanco.
export default defineConfig({
  plugins: [vue()],
  base: '/adivina-la-escena/',
})
