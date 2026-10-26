import { describe, expect, it, vi } from 'vitest';
import {
  CSVReaderBuilder,
  CsvMalformedLineException,
  CsvValidationException,
  StringReader,
} from '@fern/core/csv/opencsv';

function readAll(csv: string, skipLines = 0): string[][] {
  return new CSVReaderBuilder(new StringReader(csv)).withSkipLines(skipLines).build().readAll();
}

describe('com.opencsv CSVReader (opencsv 5.9 defaults)', () => {
  it('splits rows and fields', () => {
    expect(readAll('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  it('reads lines like BufferedReader.readLine', () => {
    expect(readAll('')).toEqual([]);
    expect(readAll('a\r\nb\rc\n')).toEqual([['a'], ['b'], ['c']]);
    expect(readAll('a\n\nb')).toEqual([['a'], [''], ['b']]);
  });

  it('quoted fields keep separators, doubled quotes and line breaks', () => {
    expect(readAll('"a,b","say ""hi""",c')).toEqual([['a,b', 'say "hi"', 'c']]);
    expect(readAll('"line 1\r\nline 2",x\ny')).toEqual([['line 1\nline 2', 'x'], ['y']]);
  });

  it('escape char: \\" and \\\\ are unescaped, other escapes are dropped', () => {
    expect(readAll('"a\\"b","c\\\\d","e\\xf"')).toEqual([['a"b', 'c\\d', 'exf']]);
    expect(readAll('x,\\"y')).toEqual([['x', '"y']]);
  });

  it('embedded quotes in an unquoted field', () => {
    expect(readAll('ab"c"d')).toEqual([['ab"c"d']]);
    expect(readAll('a,bc"d"ef,g')).toEqual([['a', 'bc"d"ef', 'g']]);
  });

  it('withSkipLines skips raw lines', () => {
    expect(readAll('h1,h2\n1,2\n3,4', 1)).toEqual([
      ['1', '2'],
      ['3', '4'],
    ]);
    expect(readAll('h1,h2', 5)).toEqual([]);
  });

  it('unterminated quoted field at the end throws CsvMalformedLineException', () => {
    expect(() => readAll('a,"b')).toThrow(CsvMalformedLineException);
  });

  it('runs the line and row validators', () => {
    const lineValidator = { isValid: vi.fn(() => true), validate: vi.fn() };
    const rowValidator = { isValid: vi.fn(() => true), validate: vi.fn() };
    const rows = new CSVReaderBuilder(new StringReader('h\n"a\nb",c\nd'))
      .withSkipLines(1)
      .withLineValidator(lineValidator)
      .withRowValidator(rowValidator)
      .build()
      .readAll();
    expect(rows).toEqual([['a\nb', 'c'], ['d']]);
    expect(lineValidator.validate.mock.calls).toEqual([['"a'], ['b",c'], ['d']]);
    expect(rowValidator.validate.mock.calls).toEqual([[['a\nb', 'c']], [['d']]]);

    const failing = new CSVReaderBuilder(new StringReader('a'))
      .withRowValidator({
        isValid: () => false,
        validate: () => {
          throw new CsvValidationException('invalid');
        },
      })
      .build();
    expect(() => failing.readAll()).toThrow(CsvValidationException);
  });
});
