import { defineConfig } from 'vite'

export default defineConfig({
  // Room traffic goes to the same Node server as production. In development
  // run npm start alongside Vite for networking; couch co-op runs on its own.
  server: { proxy: { '/play': { target: 'ws://127.0.0.1:3000', ws: true } } },
  build: { chunkSizeWarningLimit: 620 },
})
