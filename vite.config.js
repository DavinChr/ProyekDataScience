import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      'mapbox-gl': 'maplibre-gl'
    }
  },
  define: {
    global: 'globalThis',
  },
  // SEO / Core Web Vitals: chunk splitting untuk loading lebih cepat
  build: {
    rollupOptions: {
      output: {
        // PENTING: maplibre-gl TIDAK dimasukkan manualChunks sebagai string.
        // Worker maplibre-gl perlu diproses oleh mekanisme ?worker&url Vite.
        // Jika dimasukkan manual chunk, URL worker-nya akan hilang → peta blank.
        manualChunks(id) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router-dom/')
          ) return 'vendor-react';
          if (id.includes('node_modules/recharts/')) return 'vendor-charts';
          if (
            id.includes('node_modules/react-map-gl/') ||
            id.includes('node_modules/@vis.gl/')
          ) return 'vendor-map';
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
      },
      '/uploads': {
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
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
