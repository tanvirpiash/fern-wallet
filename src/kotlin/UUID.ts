import * as Crypto from 'expo-crypto';

/**
 * `java.util.UUID` — represented as its canonical lowercase string, which is also how Room
 * persisted it (`RoomTypeConverters.saveUUID` = `id.toString()`).
 */
export type UUID = string;

const UUID_RE = /^[0-9a-fA-F]{1,8}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,12}$/;

function pad(part: string, len: number): string {
  return part.padStart(len, '0');
}

export const UUID = {
  randomUUID(): UUID {
    return Crypto.randomUUID().toLowerCase();
  },

  /** Mirrors `UUID.fromString` — throws IllegalArgumentException on invalid input, normalizes the form. */
  fromString(name: string): UUID {
    if (!UUID_RE.test(name)) throw new Error(`IllegalArgumentException: Invalid UUID string: ${name}`);
    const [a, b, c, d, e] = name.split('-');
    return [pad(a, 8), pad(b, 4), pad(c, 4), pad(d, 4), pad(e, 12)].join('-').toLowerCase();
  },

  /** `UUID.nameUUIDFromBytes` isn't used; `UUID(0, 0)` style zero id: */
  zero(): UUID {
    return '00000000-0000-0000-0000-000000000000';
  },

  isValid(name: string): boolean {
    return UUID_RE.test(name);
  },
};

/** `name.toUUIDOrNull()` style helper used in several legacy places. */
export function toUUIDOrNull(name: string | null | undefined): UUID | null {
  if (name == null) return null;
  try {
    return UUID.fromString(name);
  } catch {
    return null;
  }
}
