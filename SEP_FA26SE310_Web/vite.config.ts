import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { routeImportPlugin, trackingPreviewPlugin } from './routeImportPlugin.ts'

export default defineConfig({ plugins: [react(), routeImportPlugin(), trackingPreviewPlugin()] })
