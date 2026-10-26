/**
 * Native Android pieces of the Kotlin app that have no Expo module:
 *  - static launcher shortcuts (app/src/main/res/xml/shortcuts.xml) → deep links
 *    `fernwallet://add-transaction?add_transaction_type_extra=<TYPE>` handled by RootViewModel.handleSpecialStart
 *  - Quick Settings tile `PaymentTileService` (opens the app, like the Kotlin TileService)
 *  - the vector drawables those need (ic_expense, ic_income, ic_transfer, ic_launcher_foreground)
 */
const fs = require('node:fs');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const DRAWABLES = ['ic_expense', 'ic_income', 'ic_transfer', 'ic_launcher_foreground'];

/** Debug applicationId suffix (see withFernSigning). Empty string = no suffix. */
const debugSuffix = () => process.env.FERN_DEBUG_SUFFIX ?? '.expo';

const SHORTCUTS = [
  { id: 'sc_add_expense', icon: 'ic_expense', label: 'add_expense', type: 'EXPENSE' },
  { id: 'sc_add_income', icon: 'ic_income', label: 'add_income', type: 'INCOME' },
  { id: 'sc_add_transfer', icon: 'ic_transfer', label: 'account_transfers', type: 'TRANSFER' },
];

// Labels are resolved by Android from strings; the app's strings live in JS, so write the English
// labels into a small values resource used only by shortcuts.
const SHORTCUT_LABELS = {
  add_expense: 'Add expense',
  add_income: 'Add income',
  account_transfers: 'Account transfers',
};

/** `pkg` = applicationId (debug: with suffix), `ns` = Kotlin namespace of MainActivity. */
function shortcutsXml(pkg, ns, scheme) {
  const items = SHORTCUTS.map(
    (s) => `    <shortcut
        android:shortcutId="${s.id}"
        android:enabled="true"
        android:icon="@drawable/${s.icon}"
        android:shortcutShortLabel="@string/fern_shortcut_${s.label}"
        android:shortcutLongLabel="@string/fern_shortcut_${s.label}"
        android:shortcutDisabledMessage="@string/fern_shortcut_${s.label}">
        <intent
            android:action="android.intent.action.VIEW"
            android:targetPackage="${pkg}"
            android:targetClass="${ns}.MainActivity"
            android:data="${scheme}://add-transaction?add_transaction_type_extra=${s.type}" />
    </shortcut>`,
  );
  return `<?xml version="1.0" encoding="utf-8"?>\n<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">\n${items.join('\n')}\n</shortcuts>\n`;
}

function tileServiceKotlin(pkg) {
  return `package ${pkg}

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.service.quicksettings.TileService

/** Port of the Kotlin app's PaymentTileService: tapping the tile opens the app. */
class PaymentTileService : TileService() {
    override fun onClick() {
        super.onClick()
        startRootActivity()
    }

    @SuppressLint("StartActivityAndCollapseDeprecated")
    private fun startRootActivity() {
        val intent = Intent(applicationContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val pi = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE)
            startActivityAndCollapse(pi)
        } else {
            @Suppress("DEPRECATION")
            startActivityAndCollapse(intent)
        }
    }
}
`;
}

const withFernResources = (config) =>
  withDangerousMod(config, [
    'android',
    async (cfg) => {
      const pkg = cfg.android?.package;
      const scheme = Array.isArray(cfg.scheme) ? cfg.scheme[0] : cfg.scheme;
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');
      fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
      fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
      fs.mkdirSync(path.join(res, 'values'), { recursive: true });
      for (const d of DRAWABLES) {
        fs.copyFileSync(path.join(__dirname, 'android', `${d}.xml`), path.join(res, 'drawable', `${d}.xml`));
      }
      fs.writeFileSync(path.join(res, 'xml', 'shortcuts.xml'), shortcutsXml(pkg, pkg, scheme));
      // Shortcut intents name the target package explicitly, and a debug build's applicationId carries the
      // suffix — so the debug variant gets its own copy (src/debug overrides src/main), otherwise the debug
      // shortcuts would open the release app (or nothing).
      const debugXml = path.join(cfg.modRequest.platformProjectRoot, 'app/src/debug/res/xml');
      const suffix = debugSuffix();
      if (suffix) {
        fs.mkdirSync(debugXml, { recursive: true });
        fs.writeFileSync(path.join(debugXml, 'shortcuts.xml'), shortcutsXml(`${pkg}${suffix}`, pkg, scheme));
      } else {
        fs.rmSync(path.join(debugXml, 'shortcuts.xml'), { force: true });
      }
      fs.writeFileSync(
        path.join(res, 'values', 'fern_shortcuts.xml'),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${Object.entries(SHORTCUT_LABELS)
          .map(([k, v]) => `    <string name="fern_shortcut_${k}">${v}</string>`)
          .join('\n')}\n</resources>\n`,
      );
      const javaDir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/java', ...pkg.split('.'));
      fs.mkdirSync(javaDir, { recursive: true });
      fs.writeFileSync(path.join(javaDir, 'PaymentTileService.kt'), tileServiceKotlin(pkg));
      return cfg;
    },
  ]);

const withFernManifest = (config) =>
  withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);

    main['meta-data'] = (main['meta-data'] ?? []).filter((m) => m.$['android:name'] !== 'android.app.shortcuts');
    main['meta-data'].push({ $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/shortcuts' } });
    main.$['android:screenOrientation'] = 'portrait';
    main.$['android:windowSoftInputMode'] = 'adjustResize|stateAlwaysHidden';

    app.service = (app.service ?? []).filter((s) => s.$['android:name'] !== '.PaymentTileService');
    app.service.push({
      $: {
        'android:name': '.PaymentTileService',
        'android:exported': 'true',
        'android:icon': '@drawable/ic_launcher_foreground',
        'android:label': 'Add Payment',
        'android:permission': 'android.permission.BIND_QUICK_SETTINGS_TILE',
      },
      'intent-filter': [{ action: [{ $: { 'android:name': 'android.service.quicksettings.action.QS_TILE' } }] }],
    });
    return cfg;
  });

/**
 * Signing like the Kotlin app: debug builds use the repo's `credentials/debug.jks` (same key as
 * ../debug.jks) so APKs can be updated in place, release builds read SIGNING_* env vars:
 *  - SIGNING_STORE_FILE (absolute, or relative to the project root; default `credentials/sign.jks`)
 *  - SIGNING_STORE_PASSWORD, SIGNING_KEY_ALIAS, SIGNING_KEY_PASSWORD
 * Without SIGNING_STORE_PASSWORD a release build falls back to the debug key (with a Gradle warning) so
 * `assembleRelease` works locally and in CI forks without secrets — such an APK is not for distribution.
 * Debug applicationId suffix: `FERN_DEBUG_SUFFIX` (default ".expo" — installs next to the Kotlin build,
 * with separate data). Set FERN_DEBUG_SUFFIX=".debug" to replace the Kotlin debug build and take over its data.
 */
const SIGNING_MARKER = '// fern-signing';

/**
 * `text.replace(pattern, replacement)`, but throws when [pattern] doesn't match: a template change would otherwise
 * build an APK signed with the wrong key (Drive sign-in and in-place updates break) without any error.
 */
function replaceOrThrow(text, pattern, replacement, what) {
  if (!pattern.test(text)) {
    throw new Error(`withFernAndroid: ${what} not found in android/app/build.gradle (the Expo template changed?)`);
  }
  return text.replace(pattern, replacement);
}

const withFernSigning = (config) =>
  withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    const suffix = debugSuffix();
    // Idempotent: prebuild without --clean re-applies mods to the already-modified file.
    if (gradle.includes(SIGNING_MARKER)) return cfg;
    gradle = replaceOrThrow(
      gradle,
      /signingConfigs\s*\{\s*debug\s*\{[^}]*\}/,
      `signingConfigs { ${SIGNING_MARKER}
        debug {
            storeFile file('../../credentials/debug.jks')
            storePassword 'FERN7834!DEbug'
            keyAlias 'debug'
            keyPassword 'FERN7834!DEbug'
        }
        release {
            storeFile new File(projectRoot).toPath().resolve(System.getenv('SIGNING_STORE_FILE') ?: 'credentials/sign.jks').toFile()
            storePassword System.getenv('SIGNING_STORE_PASSWORD')
            keyAlias System.getenv('SIGNING_KEY_ALIAS')
            keyPassword System.getenv('SIGNING_KEY_PASSWORD')
        }`,
      'signingConfigs { debug { … } }',
    );
    // The template signs `release` with the debug config; use the release config when secrets are present.
    gradle = replaceOrThrow(
      gradle,
      /(buildTypes\s*\{[\s\S]*?release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
      `$1if (System.getenv('SIGNING_STORE_PASSWORD')) {
                signingConfig signingConfigs.release
            } else {
                logger.warn('Fern: SIGNING_STORE_PASSWORD not set, release build is signed with the debug key')
                signingConfig signingConfigs.debug
            }`,
      "the release build type's signingConfig",
    );
    if (suffix && !gradle.includes('applicationIdSuffix')) {
      gradle = replaceOrThrow(
        gradle,
        /buildTypes\s*\{\s*debug\s*\{/,
        `buildTypes {
        debug {
            applicationIdSuffix "${suffix}"`,
        'buildTypes { debug {',
      );
    }
    cfg.modResults.contents = gradle;
    return cfg;
  });

module.exports = function withFernAndroid(config) {
  return withFernSigning(withFernManifest(withFernResources(config)));
};
