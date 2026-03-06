import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import buzzPlugin from './vite-buzz-plugin.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), buzzPlugin()],
  server: {
    host: true, // expose on local network for phone access
    allowedHosts: ['mariukha.edu.pl', 'www.mariukha.edu.pl'],
  },
  preview: {
    host: true, // expose preview server
    port: 5173,
    allowedHosts: ['mariukha.edu.pl', 'www.mariukha.edu.pl'],
  }
})
