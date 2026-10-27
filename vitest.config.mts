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
 * Item icons load their Lucide module on first use (`require` inside a function: Metro runs it on the call). On Node the
 * module must still go through the aliases above (react-native-svg stub), so each such `require` becomes a static
 * import here.
 */
const lucideRequire = /\brequire\(\s*'(lucide-react-native\/icons\/[\w-]+)'\s*\)/g;

function lucideRequires(): Plugin {
  return {
    name: 'fern-test-lucide-requires',
    enforce: 'pre',
    transform(code, id) {
      if (!code.includes("require('lucide-react-native/icons/")) return null;
      const imports: string[] = [];
      const out = code.replace(lucideRequire, (_match, request: string) => {
        const name = `__lucide${imports.length}`;
        imports.push(`import * as ${name} from '${request}';`);
        return name;
      });
      return { code: `${imports.join('\n')}\n${out}`, map: null };
    },
  };
}

// Unit tests run on Node; native Expo / React Native modules are replaced by small stubs in test/stubs
// (PORTING.md §9). Keep this list in sync with the packages `src/` imports.
export default defineConfig({
  plugins: [nativeAssets(), lucideRequires()],
  define: {
    __DEV__: 'true',
  },
  resolve: {
    alias: [
      { find: /^@fern\/(.*)$/, replacement: path.resolve(root, 'src/$1') },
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
        find: /^expo-(haptics|screen-capture|sharing|document-picker)$/,
        replacement: stub('expo-misc.ts'),
      },
      { find: /^expo-(status-bar|navigation-bar|font|splash-screen)$/, replacement: stub('expo-ui.ts') },
      // React Native and native UI libraries
      { find: /^react-native$/, replacement: stub('react-native.ts') },
      { find: /^react-native-svg$/, replacement: stub('react-native-svg.ts') },
      { find: /^react-native-safe-area-context$/, replacement: stub('react-native-safe-area-context.ts') },
      { find: /^react-native-reanimated$/, replacement: stub('react-native-reanimated.ts') },
      { find: /^react-native-gesture-handler$/, replacement: stub('react-native-gesture-handler.ts') },
      { find: /^react-native-worklets$/, replacement: stub('react-native-worklets.ts') },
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
