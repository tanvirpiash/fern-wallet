/**
 * Android permissions app.json blocks must not be ones a library needs. v1.6.1 blocked DETECT_SCREEN_CAPTURE and
 * crashed at start on Android 14+: expo-screen-capture (the app lock's secure window) registers a screen capture
 * callback when its module is created, and `Activity.registerScreenCaptureCallback` throws a SecurityException
 * without that permission. The cause was blocking a permission a library declares without reading what the library
 * does with it: every blocked permission a dependency's manifest declares is a reviewed pair here, with the reason.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8');

/** `permission library` → why blocking it is safe (checked in the library's source). */
const REVIEWED_BLOCKS: Record<string, string> = {
  'SYSTEM_ALERT_WINDOW react-native': 'only the debug / debugOptimized manifests (the dev menu overlay)',
  'READ_EXTERNAL_STORAGE expo-screen-capture': 'asked only below API 34 (ScreenCaptureModule); minSdk is 34',
  'READ_MEDIA_IMAGES expo-screen-capture': 'asked only below API 34 (ScreenCaptureModule); minSdk is 34',
  'READ_EXTERNAL_STORAGE expo-file-system': 'declared with maxSdkVersion 32 (minSdk is 34); the module never checks it',
  'WRITE_EXTERNAL_STORAGE expo-file-system':
    'declared with maxSdkVersion 32 (minSdk is 34); the module never checks it',
  'READ_EXTERNAL_STORAGE expo-image': "Glide's local storage, declared with maxSdkVersion 32; minSdk is 34",
};

/** What the libraries use at runtime; CI fails an APK without one of them. */
const RUNTIME_REQUIRED = [
  'DETECT_SCREEN_CAPTURE', // expo-screen-capture, at module creation
  'POST_NOTIFICATIONS', // expo-notifications: reminders
  'RECEIVE_BOOT_COMPLETED', // expo-notifications: reminders after a restart
  'USE_BIOMETRIC', // expo-local-authentication: the app lock
  'VIBRATE', // expo-haptics
  'INTERNET', // exchange rates, Drive
  'ACCESS_NETWORK_STATE', // the background worker's network constraint
  'WAKE_LOCK', // the background worker
];

/** The libraries (node_modules package names) whose Android manifests declare `permission`. */
function declaringLibraries(permission: string): string[] {
  const found = new Set<string>();
  const walk = (dir: string, depth: number): void => {
    if (depth > 8) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'build' || e.name === 'example' || e.name === 'examples' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (
        e.name === 'AndroidManifest.xml' &&
        fs.readFileSync(p, 'utf8').includes(`android.permission.${permission}"`)
      ) {
        const parts = path.relative(path.join(ROOT, 'node_modules'), p).split(path.sep);
        found.add(parts[0]!.startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0]!);
      }
    }
  };
  walk(path.join(ROOT, 'node_modules'), 0);
  return [...found].sort();
}

const blocked = (
  (JSON.parse(read('app.json')) as { expo: { android: { blockedPermissions?: string[] } } }).expo.android
    .blockedPermissions ?? []
).map((p) => p.replace('android.permission.', ''));

describe('Android permissions', () => {
  it('DETECT_SCREEN_CAPTURE is not blocked while expo-screen-capture registers its callback at module creation', () => {
    const deps = (JSON.parse(read('package.json')) as { dependencies: Record<string, string> }).dependencies;
    expect(deps['expo-screen-capture']).toBeDefined();
    const module = read(
      'node_modules/expo-screen-capture/android/src/main/java/expo/modules/screencapture/ScreenCaptureModule.kt',
    );
    // the native module still registers the callback on creation: the permission is required
    expect(module).toMatch(/OnCreate \{[\s\S]*registerCallback\(\)/);
    expect(blocked).not.toContain('DETECT_SCREEN_CAPTURE');
  });

  it('every blocked permission a library declares was reviewed against that library', () => {
    const unreviewed = blocked.flatMap((permission) =>
      declaringLibraries(permission)
        .map((library) => `${permission} ${library}`)
        .filter((pair) => REVIEWED_BLOCKS[pair] == null),
    );
    expect(unreviewed).toEqual([]);
  });

  it('nothing the libraries use at runtime is blocked, and CI checks the APK has all of it', () => {
    expect(blocked.filter((p) => RUNTIME_REQUIRED.includes(p))).toEqual([]);
    const required = /REQUIRED: '([^']*)'/.exec(read('.github/workflows/ci.yml'))?.[1]?.split(' ') ?? [];
    expect(required.sort()).toEqual([...RUNTIME_REQUIRED].sort());
  });
});
