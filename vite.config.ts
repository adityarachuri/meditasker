import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Expose MAINTENANCE_* env vars to the client so MAINTENANCE_MODE=true /
  // MAINTENANCE_MESSAGE=... at build time bake maintenance mode into the
  // bundle (see docs/maintenance.md). Runtime flag: public/maintenance.json.
  envPrefix: ['VITE_', 'MAINTENANCE_'],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
