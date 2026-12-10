import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import legacy from '@vitejs/plugin-legacy'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    legacy({
      targets: ['chrome >= 55', 'android >= 7'],
      renderLegacyChunks: true,
      renderModernChunks: false,
      polyfills: true,
    }),
  ],
  base: './',
  build: {
    target: 'es2015',
    cssTarget: 'chrome55',
  },
})
