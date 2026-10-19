import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';

const root = import.meta.dirname;
const stub = (file: string) => path.resolve(root, 'test/stubs', file);

/**
 * Metro bundles `require('./x.png')` / `require('./font.ttf')` as asset ids; Node would try to execute the binary.
 * Each asset `require` becomes `{ uri: 'file:///abs/path' }` (a valid RN image / expo-font source).
 */
const assetExtensions = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'ttf', 'otf'];
const assetRequire = new RegExp(String.raw`\brequire\(\s*(['"])([^'"]+\.(?:${assetExtensions.join('|')}))\1\s*\)`, 'g');

function nativeAssets(): Plugin {
  return {
    name: 'fern-test-native-assets',
    enforce: 'pre',
    transform(code, id) {
      if (!code.includes('require(')) return null;
      const file = id.split('?')[0]!;
      const out = code.replace(assetRequire, (_match, _quote: string, request: string) => {
        const uri = pathToFileURL(path.resolve(path.dirname(file), request)).href;
        return `({ uri: ${JSON.stringify(uri)} })`;
      });
      return out === code ? null : { code: out, map: null };
    },
  };
}

/**
 * Vite's module runner resolves every import through an `async` function that returns the module namespace, so a
 * module exporting `then` (the legacy FRP `src/frp/Composition*.ts`) is treated as a thenable and its importers hang
 * forever. Metro and native ESM linking don't have this problem, so only the test build renames the export:
 * `export function then` → `export { then as __then }`, and `import { then } from '…/Composition'` →
 * `import { __then as then } …`.
 */
const thenExport = /\bexport\s+function\s+then\b/;
const compositionImport = /\bimport\s*\{([^}]*)\}\s*from\s*(['"])([^'"]*\/Composition(?:N)?)\2/g;

function thenableExports(): Plugin {
  return {
    name: 'fern-test-thenable-exports',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('/node_modules/')) return null;
      let out = code;
      if (thenExport.test(out)) {
        out = `${out.replaceAll(new RegExp(thenExport, 'g'), 'function then')}\nexport { then as __then };\n`;
      }
      out = out.replace(compositionImport, (_match, names: string, quote: string, spec: string) => {
        const renamed = names
          .split(',')
          .map((name) =>
            name.replace(/^(\s*)then\b(?!\s+as\b)/, '$1__then as then').replace(/^(\s*)then(\s+as\b)/, '$1__then$2'),
          )
          .join(',');
        return `import {${renamed}} from ${quote}${spec}${quote}`;
      });
      return out === code ? null : { code: out, map: null };
    },
  };
}

// Unit tests run on Node; native Expo / React Native modules are replaced by small stubs in test/stubs
// (PORTING.md §9). Keep this list in sync with the packages `src/` imports.
export default defineConfig({
  plugins: [nativeAssets(), thenableExports()],
  define: {
    __DEV__: 'true',
  },
  resolve: {
    alias: [
      { find: /^@ivy\/(.*)$/, replacement: path.resolve(root, 'src/$1') },
      // Expo modules
      { find: /^expo-crypto$/, replacement: stub('expo-crypto.ts') },
      { find: /^expo-localization$/, replacement: stub('expo-localization.ts') },
      { find: /^expo-sqlite\/kv-store$/, replacement: stub('kv-store.ts') },
      { find: /^expo-sqlite$/, replacement: stub('expo-sqlite.ts') },
      { find: /^expo-file-system$/, replacement: stub('expo-file-system.ts') },
      { find: /^expo-application$/, replacement: stub('expo-application.ts') },
      { find: /^expo-linking$/, replacement: stub('expo-linking.ts') },
      { find: /^expo-router$/, replacement: stub('expo-router.ts') },
      { find: /^expo-local-authentication$/, replacement: stub('expo-local-authentication.ts') },
      { find: /^expo-background-task$/, replacement: stub('expo-background-task.ts') },
      { find: /^expo-task-manager$/, replacement: stub('expo-task-manager.ts') },
      { find: /^expo-notifications$/, replacement: stub('expo-notifications.ts') },
      {
        find: /^expo-(haptics|intent-launcher|screen-capture|sharing|store-review|document-picker)$/,
        replacement: stub('expo-misc.ts'),
      },
      { find: /^expo-(status-bar|font|splash-screen)$/, replacement: stub('expo-ui.ts') },
      // React Native and native UI libraries
      { find: /^react-native$/, replacement: stub('react-native.ts') },
      { find: /^react-native-svg$/, replacement: stub('react-native-svg.ts') },
      { find: /^react-native-safe-area-context$/, replacement: stub('react-native-safe-area-context.ts') },
      { find: /^react-native-reanimated$/, replacement: stub('react-native-reanimated.ts') },
      { find: /^react-native-gesture-handler$/, replacement: stub('react-native-gesture-handler.ts') },
      { find: /^react-native-worklets$/, replacement: stub('react-native-worklets.ts') },
      { find: /^react-native-android-widget$/, replacement: stub('react-native-android-widget.ts') },
      { find: /^@react-native-community\/datetimepicker$/, replacement: stub('datetimepicker.ts') },
      { find: /^@react-native-google-signin\/google-signin$/, replacement: stub('google-signin.ts') },
    ],
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
    environment: 'node',
    server: {
      deps: {
        // ESM font packages that `require('./Font.ttf')`: inline them so `nativeAssets` rewrites the require.
        inline: [/@expo-google-fonts\//, /lucide-react-native/],
      },
    },
  },
});
