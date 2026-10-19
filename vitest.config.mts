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
      { find: /^expo-sqlite$/, replacement: path.resolve(import.meta.dirname, 'test/stubs/expo-sqlite.ts') },
      { find: /^expo-file-system$/, replacement: path.resolve(import.meta.dirname, 'test/stubs/expo-file-system.ts') },
      { find: /^expo-application$/, replacement: path.resolve(import.meta.dirname, 'test/stubs/expo-application.ts') },
    ],
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
