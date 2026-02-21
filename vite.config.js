import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    // NOTE: Cross-Origin-Embedder-Policy removed intentionally.
    // 'require-corp' blocks Firebase Storage uploads/downloads because
    // Firebase doesn't send Cross-Origin-Resource-Policy headers.
    // SharedArrayBuffer (needed by wllama) won't work without it,
    // but Firebase file operations are more critical.
  },
  assetsInclude: ['**/*.gguf'],
})
