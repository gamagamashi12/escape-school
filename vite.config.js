import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  base: './',
  server: { host: true },
  plugins: mode === 'singlefile' ? [viteSingleFile()] : [],
  build: mode === 'singlefile' ? { outDir: 'dist-single', emptyOutDir: true } : {},
}));
