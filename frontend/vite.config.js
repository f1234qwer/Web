import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backend = process.env.COURSE_DEV_PROXY || 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': backend, '/media': backend },
  },
})
