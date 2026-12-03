// import { defineConfig } from 'vite';
// import react from '@vitejs/plugin-react';

// The browser asks Vite for /api/..., and Vite forwards it to the Node server.
// One address for the browser, so no CORS setup is needed.
// export default defineConfig({
//   plugins: [react()],
//   server: {
//     proxy: {
//       host: true, // listen on all network interfaces
//       '/api': 'http://localhost:3000',
//       '/uploads': 'http://localhost:3000',
//     },
//   },
// });


import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: ['expulsion-zen-dwelled.ngrok-free.dev'],
    proxy: {
      '/api': {
        target: 'http://localhost:3000', // keep your backend's real port
        changeOrigin: true,
      },
    },
  },
});