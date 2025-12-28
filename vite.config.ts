
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    // This allows process.env.API_KEY to work in the browser using 
    // the environment variable set in Vercel/Netlify settings.
    'process.env.API_KEY': JSON.stringify(process.env.API_KEY)
  }
});
