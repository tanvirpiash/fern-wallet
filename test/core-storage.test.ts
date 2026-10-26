import Storage from 'expo-sqlite/kv-store';
import { describe, expect, it } from 'vitest';
import { jsonStore } from '@fern/core/storage/jsonStore';
import { PrefTypeError, prefsFile } from '@fern/core/storage/prefs';

// The storage format is a contract with existing installs: earlier builds wrote exactly these items.
describe('core/storage', () => {
  it('prefs keep the `prefs:<file>:<key>` → {t, v} format', () => {
    const p = prefsFile('compat_test_prefs');
    p.setBoolean('lock_app', true);
    p.setInt('start_date_of_month', 5);
    p.setString('last_selected_account_id', 'a-1');
    p.setStringSet('ids', new Set(['x', 'y']));
    expect(Storage.getItemSync('prefs:compat_test_prefs:lock_app')).toBe('{"t":"b","v":true}');
    expect(Storage.getItemSync('prefs:compat_test_prefs:start_date_of_month')).toBe('{"t":"i","v":5}');
    expect(Storage.getItemSync('prefs:compat_test_prefs:last_selected_account_id')).toBe('{"t":"s","v":"a-1"}');
    expect(Storage.getItemSync('prefs:compat_test_prefs:ids')).toBe('{"t":"ss","v":["x","y"]}');
  });

  it('prefs read items written by earlier builds and keep types apart', () => {
    Storage.setItemSync('prefs:compat_old:hide_income', '{"t":"b","v":true}');
    Storage.setItemSync('prefs:compat_old:n', '{"t":"l","v":42}');
    const p = prefsFile('compat_old');
    expect(p.getBoolean('hide_income', false)).toBe(true);
    expect(p.getLong('n', 0)).toBe(42);
    expect(() => p.getInt('n', 0)).toThrow(PrefTypeError);
    expect(p.getString('n', 'fallback')).toBe('fallback');
  });

  it('prefs notify subscribers, clear removes only its file', () => {
    const p = prefsFile('compat_notify');
    const other = prefsFile('compat_other');
    other.setBoolean('k', true);
    const seen: (string | null)[] = [];
    const off = p.subscribe((key) => seen.push(key));
    p.setBoolean('a', true);
    p.clear();
    off();
    p.setBoolean('b', true);
    expect(seen).toEqual(['a', null]);
    expect(other.getBoolean('k', false)).toBe(true);
  });

  it('jsonStore keeps one JSON item per store and reads the earlier blob', () => {
    Storage.setItemSync('datastore:compat_ds', '{"feature_x":true}');
    const s = jsonStore('datastore:compat_ds');
    expect(s.get('feature_x')).toBe(true);
    s.update({ feature_y: false, feature_x: undefined });
    expect(Storage.getItemSync('datastore:compat_ds')).toBe('{"feature_y":false}');
  });
});
