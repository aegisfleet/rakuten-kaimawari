import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://aegisfleet.github.io',
  base: '/rakuten-kaimawari',
  vite: {
    plugins: [tailwindcss()],
  },
});
