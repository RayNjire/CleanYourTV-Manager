import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/api': { target: 'http://127.0.0.1:5188' } },
    host: '127.0.0.1', port: 5187, strictPort: true,
    allowedHosts: ['cleanyourtv-manager.test'],
    open: 'https://cleanyourtv-manager.test',
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
