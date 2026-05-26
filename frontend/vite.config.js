import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The UI talks to the backend via VITE_API_URL (default http://localhost:3000),
// which the backend allows cross-origin (CORS). If you'd rather avoid CORS and
// proxy in dev instead, set VITE_API_URL="" and the requests below are proxied
// to the Express server.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/health': 'http://localhost:3000',
      '/ingest': 'http://localhost:3000',
      '/query': 'http://localhost:3000',
      '/documents': 'http://localhost:3000',
      '/chunks': 'http://localhost:3000',
    },
  },
});
