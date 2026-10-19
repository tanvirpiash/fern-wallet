/**
 * NOTE(port): Room applies these conversions through the entity `Field` specs in `@ivy/android/room/Room`
 * (`fromRow`/`toRow`/`bindArg`). This class is kept for fidelity and delegates to the same conversions.
 */
import { Instant, type LocalDateTime } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { epochMilliToLocalDateTime, localDateTimeToEpochMilli } from '@ivy/kotlinx/serialization';
import { Theme } from '@ivy/base/legacy/Theme';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { IntervalType } from '@ivy/data/model/IntervalType';
import { LoanType } from '@ivy/data/model/LoanType';

/** Kotlin `Enum.valueOf(name)` — throws IllegalArgumentException for unknown names. */
function valueOf<E extends string>(enumObj: Record<string, E>, enumName: string, value: string): E {
  const v = enumObj[value];
  if (v === undefined) throw new Error(`IllegalArgumentException: No enum constant ${enumName}.${value}`);
  return v;
}

/** @SuppressWarnings("unused") */
export class RoomTypeConverters {
  /** @TypeConverter */
  saveDate(localDateTime: LocalDateTime | null): number | null {
    return localDateTime != null ? localDateTimeToEpochMilli(localDateTime) : null;
  }

  /** @TypeConverter */
  parseDate(timestampMillis: number | null): LocalDateTime | null {
    return timestampMillis != null ? epochMilliToLocalDateTime(timestampMillis) : null;
  }

  /** @TypeConverter */
  saveUUID(id: UUID | null): string | null {
    return id != null ? id.toString() : null;
  }

  /** @TypeConverter */
  parseUUID(id: string | null): UUID | null {
    return id != null ? UUID.fromString(id) : null;
  }

  /** @TypeConverter */
  saveTheme(value: Theme | null): string | null {
    return value ?? null;
  }

  /** @TypeConverter */
  parseTheme(value: string | null): Theme | null {
    return value != null ? valueOf(Theme, 'Theme', value) : null;
  }

  /** @TypeConverter */
  saveTransactionType(value: TransactionType | null): string | null {
    return value ?? null;
  }

  /** @TypeConverter */
  parseTransactionType(value: string | null): TransactionType | null {
    return value != null ? valueOf(TransactionType, 'TransactionType', value) : null;
  }

  /** @TypeConverter */
  saveRecurringIntervalType(value: IntervalType | null): string | null {
    return value ?? null;
  }

  /** @TypeConverter */
  parseRecurringIntervalType(value: string | null): IntervalType | null {
    return value != null ? valueOf(IntervalType, 'IntervalType', value) : null;
  }

  /** @TypeConverter */
  saveLoanType(value: LoanType | null): string | null {
    return value ?? null;
  }

  /** @TypeConverter */
  parseLoanType(value: string | null): LoanType | null {
    return value != null ? valueOf(LoanType, 'LoanType', value) : null;
  }

  /** @TypeConverter */
  saveInstant(value: Instant): number {
    return value.toEpochMilli();
  }

  /** @TypeConverter */
  parseInstant(value: number): Instant {
    return Instant.ofEpochMilli(value);
  }

  /** @TypeConverter */
  saveLoanRecordType(value: LoanRecordType | null): string | null {
    return value ?? null;
  }

  /** @TypeConverter */
  parseLoanRecordType(value: string | null): LoanRecordType | null {
    return value != null ? valueOf(LoanRecordType, 'LoanRecordType', value) : null;
  }
}
