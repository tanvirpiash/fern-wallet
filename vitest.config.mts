import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Unit tests run on Node; native Expo modules are replaced by small stubs in test/stubs.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@ivy\/(.*)$/, replacement: path.resolve(import.meta.dirname, 'src/$1') },
      { find: 'expo-crypto', replacement: path.resolve(import.meta.dirname, 'test/stubs/expo-crypto.ts') },
      { find: 'expo-localization', replacement: path.resolve(import.meta.dirname, 'test/stubs/expo-localization.ts') },
      { find: 'expo-sqlite/kv-store', replacement: path.resolve(import.meta.dirname, 'test/stubs/kv-store.ts') },
    ],
  },
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    environment: 'node',
  },
});
