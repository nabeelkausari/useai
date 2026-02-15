import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node18',
  dts: true,
  splitting: false,
  clean: true,
  noExternal: ['@useai/shared'],
});
