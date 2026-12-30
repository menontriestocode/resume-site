import { defineConfig } from 'vite';

// Relative base so the build works at https://<user>.github.io/<repo>/ and at a custom domain.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 800 },
});
