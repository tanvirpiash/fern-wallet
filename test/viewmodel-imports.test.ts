/**
 * Smoke test (no Kotlin counterpart): heavy feature ViewModel modules — Hilt graph, Room DAOs, DataStore, `@ivy/R`,
 * React Native — load on Node with only the shared stubs from vitest.config.mts, so ViewModel tests can import them
 * without per-test `vi.mock`s.
 * Also checks the Metro asset `require`s of the generated resources (vite plugin `nativeAssets`).
 */
import { describe, expect, it } from 'vitest';
import { DriveBackupViewModel } from '@ivy/drivebackup/ui/DriveBackupViewModel';
import { ExchangeRatesViewModel } from '@ivy/exchangerates/ExchangeRatesViewModel';
import { HomeViewModel } from '@ivy/home/HomeViewModel';
import { EditPlannedViewModel } from '@ivy/planned/edit/EditPlannedViewModel';
import { PlannedPaymentsViewModel } from '@ivy/planned/list/PlannedPaymentsViewModel';
import { drawables } from '@ivy/R/drawables';
import { fontAssets } from '@ivy/R/font';
import { SearchViewModel } from '@ivy/search/SearchViewModel';
import { SettingsViewModel } from '@ivy/settings/SettingsViewModel';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';

describe('ViewModel modules import on Node', () => {
  it.each([
    ['DriveBackupViewModel', DriveBackupViewModel],
    ['EditPlannedViewModel', EditPlannedViewModel],
    ['ExchangeRatesViewModel', ExchangeRatesViewModel],
    ['HomeViewModel', HomeViewModel],
    ['PlannedPaymentsViewModel', PlannedPaymentsViewModel],
    ['SearchViewModel', SearchViewModel],
    ['SettingsViewModel', SettingsViewModel],
  ] as const)('%s', (_name, viewModel) => {
    expect(viewModel.prototype).toBeInstanceOf(ComposeViewModel);
  });
});

describe('Metro asset requires', () => {
  it('generated bitmaps and fonts resolve to file URIs', () => {
    expect(drawables['bluecoins']).toEqual({
      kind: 'bitmap',
      source: { uri: expect.stringMatching(/^file:\/\/.*\/assets\/drawable\/bluecoins\.png$/) },
    });
    expect(fontAssets.opensans_bold).toEqual({ uri: expect.stringMatching(/\/assets\/fonts\/opensans_bold\.ttf$/) });
  });
});
