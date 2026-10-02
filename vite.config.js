import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/',
  plugins: [react()],
  resolve: {
    alias: {
      'mapbox-gl': 'maplibre-gl'
    }
  },
  define: {
    global: 'window',
  },
  // SEO / Core Web Vitals: chunk splitting untuk loading lebih cepat
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Framework React dipisah agar bisa di-cache browser lama
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          // Library chart
          'vendor-charts': ['recharts'],
          // Library peta (besar, dipisah agar tidak memblokir render awal)
          'vendor-map': ['maplibre-gl', 'react-map-gl'],
          // Library deck.gl GIS
          'vendor-deck': ['deck.gl', '@deck.gl/core', '@deck.gl/layers', '@deck.gl/react'],
        }
      }
    },
    // Naikkan batas warning chunk agar tidak spam (default 500kb)
    chunkSizeWarningLimit: 2000,
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      }
    }
  },
  preview: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})