import { defineConfig } from 'astro/config';
import { site } from './src/data/site';

export default defineConfig({
  site: site.origin,
  output: 'static',
  trailingSlash: 'always',
  server: { host: '127.0.0.1', port: 4000 },
  vite: { server: { strictPort: true } },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'never' },
});
