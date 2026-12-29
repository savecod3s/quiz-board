import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The relative base lets the same build run on any host and under any subpath.
export default defineConfig({ base: './', plugins: [react()] })
