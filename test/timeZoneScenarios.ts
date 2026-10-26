/**
 * Time-zone test scenarios (one-zone rule, `@fern/core/time/clock`): the app zone pinned with `setClock`, and a
 * "Time zone" setting that differs from the device's zone (the device mocked to Los Angeles, the setting Dhaka).
 *
 *   describe.each(ZONE_SCENARIOS)('%s', (_name, scenario) => { … scenario.at(LocalDateTime.of(…)) … })
 *   afterEach(resetZoneScenario)
 */
import { type LocalDateTime, ZoneId, ZoneOffset } from '@js-joda/core';
import { vi } from 'vitest';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { resetClock, setClock } from '@fern/core/time/clock';

export interface ZoneScenario {
  /** the zone every date of the app must use */
  readonly appZone: ZoneId;
  /** pins the zone and "now" = `local` in `appZone` */
  at(local: LocalDateTime): void;
}

function pinned(appZone: ZoneId): ZoneScenario {
  return {
    appZone,
    at: (local) => setClock({ now: local.atZone(appZone).toInstant(), zone: appZone }),
  };
}

const LOS_ANGELES = ZoneId.of('America/Los_Angeles');
const DHAKA = ZoneId.of('Asia/Dhaka');

/** The device runs in Los Angeles, the app's "Time zone" setting is Asia/Dhaka (no test override of the zone). */
const settingVsDevice: ZoneScenario = {
  appZone: DHAKA,
  at: (local) => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LOS_ANGELES);
    prefs.setString(PrefKey.timeZone, 'Asia/Dhaka');
    setClock({ now: local.atZone(DHAKA).toInstant() });
  },
};

export const ZONE_SCENARIOS: readonly (readonly [string, ZoneScenario])[] = [
  ['Asia/Dhaka (+6)', pinned(DHAKA)],
  ['America/Los_Angeles (−8/−7)', pinned(LOS_ANGELES)],
  ['Pacific/Kiritimati (+14)', pinned(ZoneId.of('Pacific/Kiritimati'))],
  ['UTC', pinned(ZoneOffset.UTC)],
  ['setting Asia/Dhaka, device America/Los_Angeles', settingVsDevice],
];

/** Undoes a scenario: the clock, the setting and the device-zone mock. */
export function resetZoneScenario(): void {
  resetClock();
  prefs.remove(PrefKey.timeZone);
  vi.restoreAllMocks();
}
