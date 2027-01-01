import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Vite config: React, Tailwind v4, and a dev proxy slot for the Phase 5 server. */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: true, port: 5173 },
  worker: { format: 'es' },
});
