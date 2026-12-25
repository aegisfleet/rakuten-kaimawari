import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://aegisfleet.github.io',
  base: '/rakuten-kaimawari',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
