import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
    allowedHosts: [
      'tameable-rancidly-sharon.ngrok-free.dev',
      '.ngrok.io',
      '.ngrok-free.dev',
    ],
  },
  build: {
    // Remove chunk-size warning (default is 500KB)
    chunkSizeWarningLimit: 2000,

    // Split big libraries into smaller chunks
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
          ui: ['lucide-react'],
          excel: ['exceljs'],
        },
      },
    },
  },
});
