/**
 * The "Time zone" setting (Fern only, user decision 2026-10-25): the IANA zones to choose from, their texts and the
 * search. The setting itself lives in `@fern/core/time/clock` (`zone()`); `setTimeZone` applies a choice app-wide.
 *
 *   timeZoneOptions(nowInstant())          // every zone, sorted by its GMT offset now, then by id
 *   searchTimeZones(options, 'dhaka')      // by city / region / id, or by offset ("gmt+6", "+5:30", "-8")
 *   readTimeZoneChoice()                   // { pinnedId: 'Europe/Berlin' | null, label: 'Device · Asia/Dhaka (GMT+6)', … }
 */
import { type Instant, ZoneId, ZoneRulesProvider } from '@js-joda/core';
import { updateTimeZone } from '@fern/core/appContext';
import { t } from '@fern/core/i18n';
import { deviceZone, deviceZoneId, nowInstant, pinnedZone } from '@fern/core/time/clock';

/** The tz database areas offered (the legacy ones — Etc/, US/, Canada/, SystemV/, … — and bare aliases are not). */
const AREAS: ReadonlySet<string> = new Set([
  'Africa',
  'America',
  'Antarctica',
  'Arctic',
  'Asia',
  'Atlantic',
  'Australia',
  'Europe',
  'Indian',
  'Pacific',
]);

export interface TimeZoneOption {
  /** the IANA id, e.g. `America/Argentina/Buenos_Aires` */
  readonly id: string;
  /** `Buenos Aires` */
  readonly city: string;
  /** `America/Argentina` (empty for UTC) */
  readonly region: string;
  /** the offset from UTC at the time the options were made */
  readonly offsetSeconds: number;
  /** `GMT-3` */
  readonly offsetLabel: string;
}

/** "GMT+6", "GMT+5:30", "GMT-8", "GMT+0" */
export function formatGmtOffset(totalSeconds: number): string {
  const sign = totalSeconds < 0 ? '-' : '+';
  const minutes = Math.round(Math.abs(totalSeconds) / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `GMT${sign}${h}${m !== 0 ? `:${String(m).padStart(2, '0')}` : ''}`;
}

function offsetSecondsAt(zone: ZoneId, at: Instant): number {
  return zone.rules().offset(at).totalSeconds();
}

/** "Asia/Dhaka (GMT+6)" */
export function zoneLabel(id: string, zone: ZoneId, at: Instant = nowInstant()): string {
  return `${id} (${formatGmtOffset(offsetSecondsAt(zone, at))})`;
}

function isOffered(id: string): boolean {
  if (id === 'UTC') return true;
  const slash = id.indexOf('/');
  return slash > 0 && AREAS.has(id.substring(0, slash));
}

function option(id: string, at: Instant): TimeZoneOption | null {
  let offsetSeconds: number;
  try {
    offsetSeconds = offsetSecondsAt(ZoneId.of(id), at);
  } catch {
    return null;
  }
  const slash = id.lastIndexOf('/');
  return {
    id,
    city: id.substring(slash + 1).replaceAll('_', ' '),
    region: slash > 0 ? id.substring(0, slash).replaceAll('_', ' ') : '',
    offsetSeconds,
    offsetLabel: formatGmtOffset(offsetSeconds),
  };
}

/** Every offered zone with its offset at `at`, sorted by offset (west to east), then by id. */
export function timeZoneOptions(at: Instant): TimeZoneOption[] {
  const ids = [...new Set(ZoneRulesProvider.getAvailableZoneIds())].filter(isOffered);
  return ids
    .flatMap((id) => option(id, at) ?? [])
    .sort((a, b) => a.offsetSeconds - b.offsetSeconds || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const OFFSET_QUERY = /^(?:gmt|utc)?\s*([+\-−])\s*(\d{1,2})(?::?(\d{2}))?$/;

/** An offset query ("gmt+6", "+05:30", "-8", "utc−3") in seconds, else null. */
function queryOffsetSeconds(query: string): number | null {
  const match = OFFSET_QUERY.exec(query);
  if (match == null) return null;
  const sign = match[1] === '+' ? 1 : -1;
  return sign * (Number(match[2]) * 3600 + Number(match[3] ?? 0) * 60);
}

const normalize = (text: string): string => text.toLowerCase().replaceAll('_', ' ').trim();

/**
 * The options matching `query`: an offset ("gmt+6", "+5:30", "-8", "UTC") matches the zones at exactly that offset;
 * other text matches the id, city or region (case-insensitive, `_` = space). Blank: all.
 */
export function searchTimeZones(options: readonly TimeZoneOption[], query: string): readonly TimeZoneOption[] {
  const q = normalize(query);
  if (q === '') return options;
  const offset = queryOffsetSeconds(q.replaceAll(' ', ''));
  if (offset != null) return options.filter((it) => it.offsetSeconds === offset);
  return options.filter((it) => {
    const text = normalize(`${it.id} ${it.city} ${it.region} ${it.offsetLabel}`);
    return text.includes(q);
  });
}

export interface TimeZoneChoice {
  /** the pinned zone's id, null = following the device */
  readonly pinnedId: string | null;
  /** "Asia/Dhaka (GMT+6)" */
  readonly deviceLabel: string;
  /** the settings row: "Device · Asia/Dhaka (GMT+6)" / "Europe/Berlin (GMT+1)" */
  readonly label: string;
}

/** The current choice and its texts (offsets as of now). */
export function readTimeZoneChoice(at: Instant = nowInstant()): TimeZoneChoice {
  const deviceLabel = zoneLabel(deviceZoneId(), deviceZone(), at);
  const pinned = pinnedZone();
  if (pinned == null) return { pinnedId: null, deviceLabel, label: t('time_zone_device', deviceLabel) };
  return { pinnedId: pinned.id(), deviceLabel, label: zoneLabel(pinned.id(), pinned, at) };
}

/** Pins the app to the zone `id`, or follows the device again (null). Everything date-based refreshes. */
export function setTimeZone(id: string | null): void {
  updateTimeZone(id);
}
