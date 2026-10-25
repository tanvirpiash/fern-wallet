#!/usr/bin/env node
// Emulator smoke walk for CI (no device available locally): installs nothing itself — expects the app to be
// installed on the single connected emulator. Drives the UI through `uiautomator dump` + `input tap`, so it needs
// only adb and Node built-ins. Every step saves a screenshot + UI dump to OUT_DIR and is recorded in report.json;
// a failing step is logged and the walk recovers (back to Home) and continues, so one run shows as much as possible.
//
// Usage: bun scripts/e2e/drive.mjs [outDir]   (env APP_ID, default com.fernwallet.app)
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const APP_ID = process.env.APP_ID ?? 'com.fernwallet.app';
const APP_LABEL = process.env.APP_LABEL ?? 'Fern Wallet';
const OUT = process.argv[2] ?? 'e2e-out';
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64 << 20 });
const adbRaw = (...args) => execFileSync('adb', args, { maxBuffer: 64 << 20 });

const report = { appId: APP_ID, startedAt: new Date().toISOString(), steps: [], systemDialogs: [] };
let shotIndex = 0;

// ---- UI tree -------------------------------------------------------------------------------------------------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) =>
  s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (m, e) =>
    e[0] === '#'
      ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
      : (ENTITIES[e] ?? m),
  );

async function dumpXml() {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      adb('shell', 'uiautomator', 'dump', '--compressed', '/sdcard/ui.xml');
      return adb('exec-out', 'cat', '/sdcard/ui.xml');
    } catch {
      await sleep(700);
    }
  }
  return '';
}

function parseNodes(xml) {
  const nodes = [];
  for (const m of xml.matchAll(/<node\b([^>]*?)\/?>/g)) {
    const a = {};
    for (const [, k, v] of m[1].matchAll(/([\w-]+)="([^"]*)"/g)) a[k] = decode(v);
    const b = /\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(a.bounds ?? '');
    if (!b) continue;
    const [x1, y1, x2, y2] = b.slice(1).map(Number);
    nodes.push({
      text: (a.text ?? '').trim(),
      desc: (a['content-desc'] ?? '').trim(),
      pkg: a.package,
      cls: a.class ?? '',
      focused: a.focused === 'true',
      checkable: a.checkable === 'true',
      checked: a.checked === 'true',
      clickable: a.clickable === 'true',
      enabled: a.enabled !== 'false',
      top: y1,
      bottom: y2,
      x: Math.round((x1 + x2) / 2),
      y: Math.round((y1 + y2) / 2),
      w: x2 - x1,
      h: y2 - y1,
    });
  }
  return nodes;
}

// System "<app> isn't responding" dialogs (run.sh hides them; kept as a fallback): another app's (the emulator's
// Pixel Launcher hung for whole walks in runs 29/32, and "Wait" brought the dialog straight back) → "Close app", so it
// restarts; one about this app → "Wait" and the current step fails (see `step`). All are in report.systemDialogs.
let appAnrInStep = null;

async function nodes() {
  let list = parseNodes(await dumpXml());
  for (let i = 0; i < 3; i++) {
    const title = list.find((n) => /isn['’]t responding$/.test(n.text));
    if (!title) break;
    const ours = title.text.startsWith(APP_LABEL);
    const choice = ours ? 'Wait' : 'Close app';
    const button = list.find((n) => n.text === choice && n.w > 0 && n.h > 0);
    report.systemDialogs.push({ at: new Date().toISOString(), title: title.text, pressed: button ? choice : null });
    console.log(`system dialog: ${title.text}${button ? ` — pressing ${choice}` : ''}`);
    if (ours) appAnrInStep = title.text;
    if (!button) break;
    adb('shell', 'input', 'tap', String(button.x), String(button.y));
    await sleep(1500);
    list = parseNodes(await dumpXml());
  }
  return list;
}

const matches = (n, m) => (m instanceof RegExp ? m.test(n.text) || m.test(n.desc) : n.text === m || n.desc === m);

async function find(m, timeoutMs = 15000) {
  const end = Date.now() + timeoutMs;
  do {
    const hit = (await nodes()).find((n) => n.w > 0 && n.h > 0 && matches(n, m));
    if (hit) return hit;
    await sleep(800);
  } while (Date.now() < end);
  return null;
}

async function tap(m, timeoutMs) {
  const n = await find(m, timeoutMs);
  if (!n) throw new Error(`not found: ${m}`);
  adb('shell', 'input', 'tap', String(n.x), String(n.y));
  await sleep(1200);
  return n;
}

async function visible(m, timeoutMs = 2500) {
  return (await find(m, timeoutMs)) != null;
}

const back = async () => {
  adb('shell', 'input', 'keyevent', '4');
  await sleep(1000);
};

// The app's window is on top (not the launcher after a back press exited it): the UI tree belongs to the app.
async function appInForeground() {
  return (await nodes()).some((n) => n.pkg === APP_ID);
}

function appRunning() {
  try {
    return adb('shell', 'pidof', APP_ID).trim().length > 0;
  } catch {
    return false;
  }
}

async function shot(name) {
  const base = `${String(++shotIndex).padStart(2, '0')}-${name}`;
  writeFileSync(join(OUT, `${base}.png`), adbRaw('exec-out', 'screencap', '-p'));
  const xml = await dumpXml();
  // Texts on screen (in order) are easier to review than the raw XML.
  const texts = parseNodes(xml)
    .map((n) => [n.text, n.desc].filter(Boolean).join(' | '))
    .filter(Boolean);
  // An empty dump = uiautomator failed (vs. a screen without texts: the window's nodes are still listed).
  const header = xml === '' ? '(uiautomator dump failed)\n' : `(${parseNodes(xml).length} nodes)\n`;
  writeFileSync(join(OUT, `${base}.txt`), header + texts.join('\n') + '\n');
  return base;
}

// A step whose screen isn't reachable in this run (e.g. nothing to open yet): recorded as skipped, not failed. Only
// for "couldn't get there"; a layout problem on a screen that was reached always fails.
class Skip extends Error {}
const skipUnless = async (m, what, timeoutMs = 3000) => {
  if (!(await visible(m, timeoutMs))) throw new Skip(`${what} not reachable`);
};

async function step(name, fn) {
  const t0 = Date.now();
  const entry = { name, ok: true, ms: 0 };
  appAnrInStep = null;
  try {
    await fn();
  } catch (e) {
    if (e instanceof Skip) entry.skipped = e.message;
    else {
      entry.ok = false;
      entry.error = String(e?.message ?? e);
    }
  }
  if (appAnrInStep != null) {
    entry.ok = false;
    entry.error = [entry.error, appAnrInStep].filter(Boolean).join('; ');
  }
  entry.running = appRunning();
  entry.foreground = entry.running && (await appInForeground());
  if (!entry.running) entry.ok = false;
  try {
    entry.screenshot = await shot(name);
  } catch (e) {
    entry.screenshotError = String(e?.message ?? e);
  }
  entry.ms = Date.now() - t0;
  report.steps.push(entry);
  const status = entry.skipped && entry.ok ? 'SKIP' : entry.ok ? 'PASS' : 'FAIL';
  const detail = entry.error ?? entry.skipped;
  console.log(`${status} ${name}${detail ? ` — ${detail}` : ''}${entry.running ? '' : ' (app not running)'}`);
  // A crash (process gone) or a back press that left the app (launcher on top): start it again for the next step.
  if (!entry.running || !entry.foreground) await launch();
  return entry.ok;
}

async function launch() {
  adb('shell', 'monkey', '-p', APP_ID, '-c', 'android.intent.category.LAUNCHER', '1');
  await sleep(3000);
}

// Back to the main screen (Home tab) after a failed or finished step.
async function home() {
  for (let i = 0; i < 4 && !(await visible('Home', 1500)); i++) {
    await back();
    if (!(await appInForeground())) break;
  }
  if (!appRunning() || !(await appInForeground())) await launch();
  if (await visible('Home', 3000)) await tap('Home', 2000);
}

// ---- Keyboard over sheets / forms -------------------------------------------------------------------------------

// Top edge (px) of the visible soft keyboard, or null when it isn't shown / can't be read: the IME insets source
// (`InsetsSource … type=ime frame=[…] visible=true`, Android 11+), else the InputMethod window's frame.
function keyboardTop() {
  const read = (...args) => {
    try {
      return adb('shell', 'dumpsys', ...args);
    } catch {
      return '';
    }
  };
  const ime = [...read('window').matchAll(/type=ime[^\n]*?frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\][^\n]*?visible=true/g)]
    .map((m) => Number(m[2]))
    .filter((y) => y > 0);
  if (ime.length > 0) return Math.min(...ime);
  const dump = read('window', 'InputMethod');
  if (!/isVisible=true|isOnScreen=true|mViewVisibility=0x0\b/.test(dump)) return null;
  const tops = [...dump.matchAll(/(?:mFrame|frame)=\[(\d+),(\d+)\]\[(\d+),(\d+)\]/g)]
    .map((m) => Number(m[2]))
    .filter((y) => y > 0);
  return tops.length > 0 ? Math.max(...tops) : null;
}

// Taps the first text field on screen, then checks that the keyboard didn't push the form out of view: the focused
// field, the title and the action button (`buttons`; null = the screen has none, e.g. a search) must be on screen and
// above the keyboard. `contentAbove`: nothing tappable of the window may reach under the keyboard (a picker's list must
// end above it, or its last items can't be scrolled into view); full-window layers (scrim, screen root) don't count.
// Leaves the keyboard closed again (back).
async function checkKeyboard({ title, buttons = /^(Add|Save|Create)$/, contentAbove = false }) {
  const field = (await nodes()).find((n) => /EditText/.test(n.cls) && n.w > 0 && n.h > 0);
  if (!field) throw new Error('no text field on screen');
  adb('shell', 'input', 'tap', String(field.x), String(field.y));
  await sleep(2000);
  const kbTop = keyboardTop();
  const list = await nodes();
  const screenH = Math.max(...list.map((n) => n.bottom));
  const limit = kbTop ?? screenH;
  const problems = [];
  // can't read the keyboard's position: check against the screen only, and say so in the report
  if (kbTop == null) (report.warnings ??= []).push(`${title ?? 'form'}: keyboard position not detected`);
  const focused = list.find((n) => n.focused && /EditText/.test(n.cls));
  if (!focused) problems.push('focused field not found');
  else if (focused.bottom > limit)
    problems.push(`focused field under the keyboard (bottom ${focused.bottom} > ${limit})`);
  const titleNode = title ? list.find((n) => matches(n, title)) : null;
  if (title && !titleNode) problems.push(`title "${title}" not on screen`);
  else if (titleNode && titleNode.top < 0) problems.push(`title pushed off the top (top ${titleNode.top})`);
  if (buttons != null) {
    const button = list.find((n) => matches(n, buttons) && n.w > 0 && n.h > 0);
    if (!button) problems.push('action button not on screen');
    else if (button.bottom > limit)
      problems.push(`action button under the keyboard (bottom ${button.bottom} > ${limit})`);
  }
  if (contentAbove && kbTop != null) {
    const under = list.filter(
      (n) => n.pkg === APP_ID && n.clickable && n.w > 0 && n.h > 0 && n.h < screenH * 0.8 && n.bottom > kbTop + 4,
    );
    if (under.length > 0)
      problems.push(
        `${under.length} item(s) under the keyboard (e.g. "${under[0].text || under[0].desc}" bottom ${under[0].bottom} > ${kbTop})`,
      );
  }
  await shot('keyboard');
  await back(); // close the keyboard
  if (problems.length > 0) throw new Error(problems.join('; '));
}

// Ticks every unchecked checkbox one at a time (re-reading the screen after each tap, so a tap can't be undone by a
// nested or re-laid-out checkbox), then accepts.
async function acceptDisclaimer() {
  for (let i = 0; i < 12; i++) {
    const n = (await nodes()).find((x) => x.checkable && !x.checked && x.w > 0 && x.h > 0);
    if (!n) break;
    adb('shell', 'input', 'tap', String(n.x), String(n.y));
    await sleep(600);
  }
  await tap('I accept and agree');
}

// ---- Walk ----------------------------------------------------------------------------------------------------

const ONBOARDING_OR_HOME =
  /Offline account|I accept and agree|Start fresh|Set currency|Add accounts|Add categories|^Home$/;

async function main() {
  adb('logcat', '-c');
  await launch();

  await step('launch', async () => {
    if (!(await find(ONBOARDING_OR_HOME, 90000))) throw new Error('no onboarding or home screen within 90 s');
  });

  if (await visible('I accept and agree', 2000)) {
    await step('disclaimer-accept', acceptDisclaimer);
  }

  // The login section appears ~1 s after the onboarding splash (OnboardingRouter.splashNext) + its entering animation.
  if (await visible('Offline account', 15000)) await step('onboarding-offline', () => tap('Offline account'));
  if (await visible('Start fresh', 5000)) await step('onboarding-start-fresh', () => tap('Start fresh'));
  if (await visible(/^Set [A-Z]{3}$/, 5000)) await step('onboarding-currency', () => tap(/^Set [A-Z]{3}$/));
  // Accounts / categories steps: add one suggestion (exercises account/category creation), then continue; the
  // button reads "Skip" until something was added.
  if (await visible('Add accounts', 5000)) {
    await step('onboarding-accounts', async () => {
      if (await visible('Cash', 3000)) await tap('Cash');
      await tap(/^(Next|Skip)$/);
    });
  }
  if (await visible('Add categories', 5000)) {
    await step('onboarding-categories', async () => {
      if (await visible('Food & Drinks', 3000)) await tap('Food & Drinks');
      await tap(/^(Finish|Skip)$/);
    });
  }
  if (await visible('I accept and agree', 3000)) {
    await step('disclaimer-accept-late', acceptDisclaimer);
  }

  await step('home', async () => {
    if (!(await find('Home', 20000))) throw new Error('Home tab not visible');
  });

  await step('accounts-tab', () => tap('Accounts'));
  await step('add-account-sheet', () => tap('Add account'));
  await step('keyboard-new-account', () => checkKeyboard({ title: 'New account' }));
  // a sheet opened from a sheet: the currency picker's search, its list must end above the keyboard
  await step('keyboard-currency-picker', async () => {
    await skipUnless('Select currency', 'currency row');
    await tap('Select currency');
    await sleep(1000);
    await checkKeyboard({ title: 'Select currency', buttons: null, contentAbove: true });
  });
  await home();

  await step('add-transaction-sheet', () => tap('Add transaction'));
  await step('add-expense', () => tap('Add expense'));
  await home();

  const moreItems = [
    ['settings', 'Settings'],
    ['categories', 'Categories'],
    ['planned-payments', /^Planned/],
    ['budgets', 'Budgets'],
    ['loans', 'Loans'],
    ['reports', 'Reports'],
    ['exchange-rates', 'Exchange rates'],
  ];
  // screens with a create sheet that has a text field: the keyboard must not push the sheet out of view
  const keyboardSheets = {
    categories: ['Add category', 'Create category'],
    budgets: ['Add budget', 'Create budget'],
    loans: ['Add loan', 'New loan'],
  };
  // more text fields per screen: [step name, run]; each starts on the screen (see the loop)
  const keyboardSteps = {
    settings: [
      [
        'keyboard-settings-name',
        async () => {
          await skipUnless(/^Edit name/, 'name row');
          await tap(/^Edit name/);
          await sleep(1000);
          await checkKeyboard({ title: 'Edit name', buttons: 'Save' });
        },
      ],
      [
        'keyboard-time-zone-search',
        async () => {
          await skipUnless('Time zone', 'time zone row');
          await tap('Time zone');
          await sleep(1000);
          await checkKeyboard({ title: 'Time zone', buttons: null, contentAbove: true });
        },
      ],
    ],
    'planned-payments': [
      [
        'keyboard-edit-planned',
        async () => {
          await skipUnless('Add payment', 'add planned payment');
          await tap('Add payment');
          await sleep(1200);
          // a new planned payment opens with the payment type sheet (picking a type opens the amount keypad): close it
          if (await visible('Choose payment type', 2000)) await back();
          await checkKeyboard({ title: 'Add planned payment', buttons: 'Save' });
        },
      ],
    ],
    'exchange-rates': [
      ['keyboard-exchange-rates-search', () => checkKeyboard({ title: 'Exchange rates', buttons: null })],
    ],
  };
  for (const [name, label] of moreItems) {
    await step(`more-${name}`, async () => {
      await tap('More');
      await tap(label);
      await sleep(1500);
    });
    const sheet = keyboardSheets[name];
    if (sheet) {
      await step(`keyboard-${name}`, async () => {
        await tap(sheet[0]);
        await sleep(1200);
        await checkKeyboard({ title: sheet[1] });
      });
    }
    for (const [stepName, run] of keyboardSteps[name] ?? []) {
      // back on the screen first (a previous step leaves its sheet open; only the sheet's window is dumped then)
      for (let i = 0; i < 3 && !(await visible(label, 1000)); i++) await back();
      await step(stepName, run);
    }
    await home();
  }

  await step('search', async () => {
    await tap('More'); // search sits at the top of the More sheet
    await tap(/^Search/);
    await sleep(1000);
  });
  // the search field sits in the top bar; the results list must shrink above the keyboard
  await step('keyboard-search', () => checkKeyboard({ buttons: null }));
  await home();

  await step('deeplink-add-expense', async () => {
    adb(
      'shell',
      'am',
      'start',
      '-a',
      'android.intent.action.VIEW',
      '-d',
      'fernwallet://add-transaction?add_transaction_type_extra=EXPENSE',
    );
    // a new expense opens with the amount keypad on top ("Set")
    if (!(await find(/^(Add|Save|Set)$|Expense/, 15000)))
      throw new Error('no edit-transaction screen after the deep link');
  });
  // Edit transaction (a screen, not a sheet): close the amount keypad, then type in the title field
  await step('keyboard-edit-transaction', async () => {
    if (await visible('Set', 2000)) await back();
    await sleep(800);
    await checkKeyboard({ buttons: /^(Add|Save)$/ });
  });
  // the description sheet (multiline field) and the tags sheet + "New tag" (a sheet over a sheet)
  await step('keyboard-description-sheet', async () => {
    await skipUnless(/^Description:/, 'description row');
    await tap(/^Description:/);
    await sleep(1000);
    await checkKeyboard({ title: 'Description', buttons: 'Save' });
    await back(); // close the sheet
  });
  await step('keyboard-tags-sheet', async () => {
    await skipUnless(/^Tags:/, 'tags row');
    await tap(/^Tags:/);
    await sleep(1000);
    await checkKeyboard({ title: 'Tags', buttons: 'Done' });
  });
  await step('keyboard-new-tag-sheet', async () => {
    await skipUnless('New tag', 'tags sheet');
    await tap('New tag');
    await sleep(1000);
    await checkKeyboard({ title: 'Tag Name', buttons: 'Done' });
  });
  await home();

  // the type-the-name delete dialog (a Dialog with a text field): Delete must stay above the keyboard. Nothing is
  // deleted: Delete stays disabled until the name is typed, and the walk backs out.
  await step('keyboard-delete-account-dialog', async () => {
    await tap('Accounts');
    await skipUnless('Cash', 'an account');
    await tap('Cash');
    await sleep(1500);
    await tap('Delete'); // top bar
    await sleep(800);
    await tap('Delete'); // first confirmation
    await sleep(1200);
    await checkKeyboard({ title: 'Confirm deletion', buttons: 'Delete' });
  });
  await home();

  // a deep link while a sheet is open: the new screen comes up without the old screen's sheet on top of it (a sheet
  // is a window of its own; it used to stay over the edit-transaction screen)
  await step('deeplink-over-open-sheet', async () => {
    await tap('Accounts');
    await tap('Add account');
    await sleep(1200);
    await skipUnless('New account', 'the account sheet');
    if (keyboardTop() != null) await back(); // the name field's keyboard (back again would close the sheet)
    adb(
      'shell',
      'am',
      'start',
      '-a',
      'android.intent.action.VIEW',
      '-d',
      'fernwallet://add-transaction?add_transaction_type_extra=EXPENSE',
    );
    if (await visible('Set', 8000)) await back(); // the amount keypad of a new expense
    await sleep(800);
    if (await visible('New account', 1500)) throw new Error('the "New account" sheet stayed on top of the new screen');
    if (!(await visible(/^(Add|Save)$/, 5000))) throw new Error('no edit-transaction screen after the deep link');
  });
  await home();

  report.finishedAt = new Date().toISOString();
}

try {
  await main();
} catch (e) {
  report.fatal = String(e?.stack ?? e);
  console.error(e);
} finally {
  writeFileSync(join(OUT, 'logcat-full.txt'), adb('logcat', '-d', '-v', 'threadtime'));
  writeFileSync(
    join(OUT, 'logcat-errors.txt'),
    adb(
      'logcat',
      '-d',
      '-v',
      'threadtime',
      '*:S',
      'ReactNativeJS:V',
      'AndroidRuntime:E',
      'ReactNative:W',
      'Expo:W',
      '*:E',
    ),
  );
  report.passed = report.steps.filter((s) => s.ok).length;
  report.failed = report.steps.filter((s) => !s.ok).length;
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`\n${report.passed} passed, ${report.failed} failed`);
}
