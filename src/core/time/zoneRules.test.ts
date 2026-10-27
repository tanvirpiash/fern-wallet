import { Instant, LocalDateTime, ZoneId, ZoneOffset, ZoneRulesProvider } from '@js-joda/core';
import { describe, expect, it } from 'vitest';
import { TZDB } from './tzdb.generated';
import './zoneRules';

/** every ~200 days from 1850 to 2250, so each zone's history, DST seasons and the far future are all sampled */
const INSTANTS = Array.from({ length: 731 }, (_, i) =>
  Instant.parse('1850-01-01T00:00:00Z').plusSeconds(i * 200 * 86_400 + (i % 24) * 3_600),
);
/** local times in and around DST changes (gaps and overlaps resolve the same way) */
const LOCAL = [
  LocalDateTime.of(2026, 3, 29, 2, 30),
  LocalDateTime.of(2026, 10, 25, 2, 30),
  LocalDateTime.of(2026, 3, 8, 2, 30),
  LocalDateTime.of(2026, 11, 1, 1, 30),
  LocalDateTime.of(2090, 4, 2, 2, 30),
];

function snapshot(ids: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of ids) {
    const rules = ZoneRulesProvider.getRules(id);
    const offsets = INSTANTS.map((at) => rules.offset(at).totalSeconds());
    const local = LOCAL.map((t) =>
      rules
        .validOffsets(t)
        .map((o: ZoneOffset) => o.totalSeconds())
        .join('/'),
    );
    out[id] = `${offsets.join(',')}|${local.join(',')}`;
  }
  return out;
}

describe('time-zone rules, unpacked one zone at a time', () => {
  it('the same zone list, rules and errors as the full @js-joda/timezone build; the data matches the package', async () => {
    const ids = [...ZoneRulesProvider.getAvailableZoneIds()];
    expect(ids).toHaveLength(TZDB.zones.length + TZDB.links.length);
    const lazy = snapshot(ids);
    expect(() => ZoneId.of('Mars/Olympus')).toThrow('Unknown time-zone ID: Mars/Olympus');
    expect(ZoneId.of('US/Pacific').rules().offset(Instant.parse('2026-07-01T00:00:00Z')).id()).toBe('-07:00');

    // the package's full build plugs its own provider over this one
    await import('@js-joda/timezone');
    expect([...ZoneRulesProvider.getAvailableZoneIds()]).toEqual(ids);
    expect(snapshot(ids)).toEqual(lazy);
    expect((ZoneRulesProvider as unknown as { getTzdbData(): unknown }).getTzdbData()).toEqual(TZDB);
  });
});
