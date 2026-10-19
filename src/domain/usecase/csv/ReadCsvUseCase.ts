import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';

export class ReadCsvUseCase {
  static readonly Tag = Context.Service<ReadCsvUseCase>('com.ivy.domain.usecase.csv.ReadCsvUseCase');
  static readonly layer: Layer.Layer<ReadCsvUseCase> = injectable(
    ReadCsvUseCase.Tag,
    () => [] as const,
    () => new ReadCsvUseCase(),
  );

  readCsv(csv: string): string[][] {
    // NOTE(port): `CSVReaderBuilder(StringReader(csv))` with a line validator and a row validator that accept
    // everything (`isValid = true`, `validate` does nothing) → `CSVReader` below, a port of opencsv 5.9's
    // default `CSVReader` + `CSVParser`.
    const csvReader = new CSVReader(csv);

    return csvReader.readAll().map((it) => [...it]);
  }
}

// ---------------------------------------------------------------- NOTE(port): opencsv (com.opencsv) equivalent

/**
 * opencsv `CSVReader` with the default `CSVParser` (separator `,`, quote `"`, escape `\`, `strictQuotes = false`,
 * `ignoreLeadingWhiteSpace = true`, `ignoreQuotations = false`, `NullFieldIndicator.NEITHER`).
 * Lines are read like `BufferedReader.readLine()` (terminated by `\n`, `\r` or `\r\n`).
 */
class CSVReader {
  private readonly lines: string[];
  private linesRead = 0;
  private readonly parser = new CSVParser();

  constructor(text: string) {
    this.lines = text.length === 0 ? [] : text.split(/\r\n|\r|\n/);
    // `readLine()` doesn't report an empty line after the last line terminator
    if (this.lines.length > 0 && /(\r\n|\r|\n)$/.test(text)) this.lines.pop();
  }

  readAll(): string[][] {
    const allElements: string[][] = [];
    for (;;) {
      const next = this.readNext();
      if (next == null) break;
      allElements.push(next);
    }
    return allElements;
  }

  private readNext(): string[] | null {
    let result: string[] | null = null;
    do {
      const nextLine = this.linesRead < this.lines.length ? this.lines[this.linesRead++] : null;
      if (nextLine == null) {
        if (this.parser.isPending()) {
          throw new Error(
            `CsvMalformedLineException: Unterminated quoted field at end of CSV line (line ${this.linesRead})`,
          );
        }
        return result;
      }
      const r = this.parser.parseLineMulti(nextLine);
      if (r.length > 0) {
        result = result == null ? r : [...result, ...r];
      }
    } while (this.parser.isPending());
    return result;
  }
}

class CSVParser {
  private readonly separator = ',';
  private readonly quotechar = '"';
  private readonly escape = '\\';
  private readonly strictQuotes = false;
  private readonly ignoreLeadingWhiteSpace = true;
  private readonly ignoreQuotations = false;

  private pending: string | null = null;
  private inField = false;

  isPending(): boolean {
    return this.pending != null;
  }

  parseLineMulti(nextLine: string): string[] {
    return this.parseLine(nextLine, true);
  }

  private parseLine(nextLine: string, multi: boolean): string[] {
    if (!multi && this.pending != null) {
      this.pending = null;
    }

    const tokensOnThisLine: string[] = [];
    let out = '';
    let i = 0;
    let inQuotes = false;
    let fieldWasQuoted = false;
    if (this.pending != null) {
      out += this.pending;
      this.pending = null;
      inQuotes = !this.ignoreQuotations;
    }

    while (i < nextLine.length) {
      const c = nextLine[i++];
      if (c === this.escape) {
        if (!this.strictQuotes) {
          this.inField = true;
        }
        // handleEscapeCharacter: an escape followed by a quote or an escape keeps the next char; otherwise it's dropped
        if (this.isNextCharacterEscapable(nextLine, this.isInQuotes(inQuotes), i - 1)) {
          out += nextLine[i++];
        }
      } else if (c === this.quotechar) {
        if (this.isNextCharacterEscapedQuote(nextLine, this.isInQuotes(inQuotes), i - 1)) {
          out += nextLine[i++];
        } else {
          inQuotes = !inQuotes;
          if (out.length === 0) {
            fieldWasQuoted = true;
          }
          // the tricky case of an embedded quote in the middle: a,bc"d"ef,g
          if (!this.strictQuotes) {
            if (
              i > 2 && // not on the beginning of the line
              nextLine[i - 2] !== this.separator && // not at the beginning of an escape sequence
              nextLine.length > i &&
              nextLine[i] !== this.separator // not at the end of an escape sequence
            ) {
              if (this.ignoreLeadingWhiteSpace && out.length > 0 && out.trim().length === 0) {
                out = '';
              } else {
                out += c;
              }
            }
          }
        }
        this.inField = !this.inField;
      } else if (c === this.separator && !(inQuotes && !this.ignoreQuotations)) {
        tokensOnThisLine.push(out);
        out = '';
        fieldWasQuoted = false;
        this.inField = false;
      } else {
        if (!this.strictQuotes || (inQuotes && !this.ignoreQuotations)) {
          out += c;
          this.inField = true;
        }
      }
    }
    void fieldWasQuoted;

    // line is done - check status
    if (inQuotes && !this.ignoreQuotations) {
      if (multi) {
        // continuing a quoted section, re-append newline
        out += '\n';
        this.pending = out;
        return tokensOnThisLine; // this partial content is not to be added to field list yet
      } else {
        throw new Error('IOException: Un-terminated quoted field at end of CSV line');
      }
    } else {
      this.inField = false;
    }
    tokensOnThisLine.push(out);
    return tokensOnThisLine;
  }

  private isInQuotes(inQuotes: boolean): boolean {
    return (inQuotes && !this.ignoreQuotations) || this.inField;
  }

  private isNextCharacterEscapedQuote(nextLine: string, inQuotes: boolean, i: number): boolean {
    return inQuotes && nextLine.length > i + 1 && nextLine[i + 1] === this.quotechar;
  }

  private isNextCharacterEscapable(nextLine: string, inQuotes: boolean, i: number): boolean {
    return (
      inQuotes && nextLine.length > i + 1 && (nextLine[i + 1] === this.quotechar || nextLine[i + 1] === this.escape)
    );
  }
}
