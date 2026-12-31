import { defineConfig } from 'vite'

export default defineConfig({
  // Room traffic goes to the same Node server as production. In development
  // run npm start alongside Vite for networking; couch co-op runs on its own.
  server: { proxy: { '/play': { target: 'ws://127.0.0.1:3000', ws: true } } },
  build: {
    chunkSizeWarningLimit: 620,
    rollupOptions: {
      output: {
        // Cache the renderer and portrait independently of the gameplay code.
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
          if (id.endsWith('/src/sculpt.json')) return 'sculpt'
        },
      },
    },
  },
})
