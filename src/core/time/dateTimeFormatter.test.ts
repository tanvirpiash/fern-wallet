/** java.time patterns with text fields (more parsing cases: `test/csv-date-parsing.test.ts`). */
import { LocalDate, LocalDateTime } from '@js-joda/core';
import { describe, expect, it } from 'vitest';
import { Locale } from '@fern/core/i18n/locale';
import { DateTimeFormatter } from './dateTimeFormatter';

describe('DateTimeFormatter', () => {
  it('formats text fields in the locale', () => {
    const dt = LocalDateTime.of(2024, 3, 5, 14, 7);
    expect(DateTimeFormatter.ofPattern('dd MMM, yyyy HH:mm', Locale.US).format(dt)).toBe('05 Mar, 2024 14:07');
    expect(DateTimeFormatter.ofPattern('EEE, dd MMM', Locale.US).format(dt)).toBe('Tue, 05 Mar');
    expect(DateTimeFormatter.ofPattern('yyyyMMdd-HHmm').format(dt)).toBe('20240305-1407');
    expect(DateTimeFormatter.ofPattern('EEEE, d. MMMM', Locale.GERMAN).format(dt)).toBe('Dienstag, 5. März');
  });

  it('parses its own texts', () => {
    expect(LocalDate.parse('05 Mar 2024', DateTimeFormatter.ofPattern('dd MMM yyyy', Locale.US).toJoda())).toEqual(
      LocalDate.of(2024, 3, 5),
    );
  });
});
