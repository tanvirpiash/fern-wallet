/**
 * Android permissions app.json blocks must not be ones a library needs. v1.6.1 blocked DETECT_SCREEN_CAPTURE and
 * crashed at start on Android 14+: expo-screen-capture (the app lock's secure window) registers a screen capture
 * callback when its module is created, and `Activity.registerScreenCaptureCallback` throws a SecurityException
 * without that permission.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (file: string): string => fs.readFileSync(path.join(ROOT, file), 'utf8');

describe('Android permissions', () => {
  it('DETECT_SCREEN_CAPTURE is not blocked while expo-screen-capture registers its callback at module creation', () => {
    const app = JSON.parse(read('app.json')) as { expo: { android: { blockedPermissions?: string[] } } };
    const blocked = app.expo.android.blockedPermissions ?? [];
    const deps = (JSON.parse(read('package.json')) as { dependencies: Record<string, string> }).dependencies;
    expect(deps['expo-screen-capture']).toBeDefined();
    const module = read(
      'node_modules/expo-screen-capture/android/src/main/java/expo/modules/screencapture/ScreenCaptureModule.kt',
    );
    // the native module still registers the callback on creation: the permission is required
    expect(module).toMatch(/OnCreate \{[\s\S]*registerCallback\(\)/);
    expect(blocked).not.toContain('android.permission.DETECT_SCREEN_CAPTURE');
  });

  it('CI checks the APK still has it', () => {
    expect(read('.github/workflows/ci.yml')).toMatch(/REQUIRED: 'DETECT_SCREEN_CAPTURE'/);
  });
});
