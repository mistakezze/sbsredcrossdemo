import { createServer } from '../frontend/node_modules/vite/dist/node/index.js'
import { fileURLToPath } from 'node:url'

process.env.VITE_BACKEND_URL = 'http://127.0.0.1:8080'
const server = await createServer({
  root: fileURLToPath(new URL('../frontend/', import.meta.url)),
  server: { host: '127.0.0.1', port: 5173, strictPort: true, open: false }
})
await server.listen()
server.printUrls()
