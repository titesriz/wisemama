import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import backofficePlugin from './scripts/backofficePlugin.js';

export default defineConfig(({ command, mode }) => {
  // `npm run backoffice`: Anna's local server, the only one that can write
  // the published content files (see scripts/backofficePlugin.js).
  const backoffice = command === 'serve' && mode === 'backoffice';
  return {
    plugins: [react(), ...(backoffice ? [backofficePlugin()] : [])],
    server: {
      // Lets the dev server accept requests tunneled through ngrok (free tier
      // hands out a new random subdomain on each launch) for remote testing.
      // The back office refuses those requests anyway.
      allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app'],
    },
  };
});
