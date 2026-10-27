/**
 * The IANA time-zone rules for js-joda, unpacked one zone at a time (user decision 2026-10-27). `@js-joda/timezone`
 * unpacks all 344 zones when it loads (≈ 200 ms at every app start on an interpreter); this installs its empty build
 * and hands it a zone's packed data the first time the zone is used. Same data (`tzdb.generated.ts`, from the package
 * by `scripts/gen-tzdb.mjs`), same rules and the same zone list (zones, then links, in the package's order).
 * Import it for its effect before using a named zone (`./clock` and `./dateTimeFormatter` do).
 */
import '@js-joda/timezone/dist/js-joda-timezone-empty';
import { ZoneId, ZoneRulesProvider, type ZoneRules } from '@js-joda/core';
import { TZDB } from './tzdb.generated';

/** What the timezone build plugs into js-joda's provider besides the typed members. */
const provider = ZoneRulesProvider as typeof ZoneRulesProvider & {
  loadTzdbData(packed: typeof TZDB): void;
  getTzdbData(): typeof TZDB;
};

/** zone name → its packed data */
const packedZones = new Map(TZDB.zones.map((packed) => [packed.slice(0, packed.indexOf('|')), packed]));
/** link name → the zone it points to */
const linkTargets = new Map(
  TZDB.links.map((link) => {
    const [target = '', name = ''] = link.split('|');
    return [name, target];
  }),
);
const availableZoneIds: string[] = [...packedZones.keys(), ...linkTargets.keys()];
const unpacked = new Set<string>();
const tzdbRules: (zoneId: string) => ZoneRules = provider.getRules;

provider.getRules = (zoneId: string): ZoneRules => {
  const name = linkTargets.get(zoneId) ?? zoneId;
  const packed = packedZones.get(name);
  if (packed != null && !unpacked.has(name)) {
    unpacked.add(name);
    provider.loadTzdbData({ version: TZDB.version, zones: [packed], links: [] });
  }
  // an unknown id throws "Unknown time-zone ID" like the full build
  return tzdbRules(name);
};
provider.getAvailableZoneIds = () => availableZoneIds;
provider.getTzdbData = () => TZDB;

// the full build's start-up step: the system default is the device's named zone (read through Intl)
try {
  const device = ZoneId.of(Intl.DateTimeFormat().resolvedOptions().timeZone);
  ZoneId.systemDefault = () => device;
} catch {
  // js-joda's own default stays
}
