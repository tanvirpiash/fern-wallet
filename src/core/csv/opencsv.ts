/**
 * `com.opencsv` (opencsv 5.9) equivalent: the parts the app uses, i.e.
 *
 *   CSVReaderBuilder(StringReader(csv)).withSkipLines(1).withLineValidator(…).withRowValidator(…).build().readAll()
 *   ->
 *   new CSVReaderBuilder(new StringReader(csv)).withSkipLines(1).withLineValidator(…).withRowValidator(…).build().readAll()
 *
 * `CSVReader` uses the default `CSVParser` (separator `,` unless `withSeparator`, quote `"`, escape `\`, `strictQuotes = false`,
 * `ignoreLeadingWhiteSpace = true`, `ignoreQuotations = false`, `NullFieldIndicator.NEITHER`).
 * Lines are read like `BufferedReader.readLine()` (terminated by `\n`, `\r` or `\r\n`); a quoted field spanning
 * several lines is joined with `\n`.
 */

// ---------------------------------------------------------------- parseCsv

/**
 * Every row of `csv` (the app's only use: default parser, no-op validators), after skipping `skipLines` raw lines
 * (skipped lines aren't parsed, so a multi-line header field isn't joined). Throws `CsvMalformedLineException` on an
 * unterminated quoted field at the end.
 */
export function parseCsv(csv: string, skipLines = 0, separator: CsvSeparator = ','): string[][] {
  return new CSVReaderBuilder(new StringReader(csv))
    .withSkipLines(skipLines)
    .withSeparator(separator)
    .build()
    .readAll();
}

export type CsvSeparator = ',' | ';' | '\t';

/**
 * The separator of a CSV / TSV text: the one of `,`, `;` and tab that splits its first line into the most fields
 * (a tie: `,`). NOTE: Kotlin read only `,` (the manual import retried `;` by rewriting the text).
 */
export function detectCsvSeparator(csv: string): CsvSeparator {
  const firstLine = csv.split(/\r\n|\r|\n/, 1)[0] ?? '';
  let best: CsvSeparator = ',';
  let bestCount = 0;
  for (const separator of [',', ';', '\t'] as const) {
    let count: number;
    try {
      count = parseCsv(firstLine, 0, separator)[0]?.length ?? 0;
    } catch {
      count = 0;
    }
    if (count > bestCount) {
      best = separator;
      bestCount = count;
    }
  }
  return best;
}

// ---------------------------------------------------------------- java.io.StringReader

/** `java.io.StringReader` — only carries the text to read. */
export class StringReader {
  constructor(readonly s: string) {}
}

// ---------------------------------------------------------------- com.opencsv.validators

/** `com.opencsv.validators.LineValidator` */
export interface LineValidator {
  isValid(line: string | null): boolean;
  /** throws `CsvValidationException` when the line is invalid */
  validate(line: string | null): void;
}

/** `com.opencsv.validators.RowValidator` */
export interface RowValidator {
  isValid(row: readonly string[] | null): boolean;
  /** throws `CsvValidationException` when the row is invalid */
  validate(row: readonly string[] | null): void;
}

// ---------------------------------------------------------------- com.opencsv.exceptions

/** `com.opencsv.exceptions.CsvValidationException` */
export class CsvValidationException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CsvValidationException';
  }
}

/** `com.opencsv.exceptions.CsvMalformedLineException` (an `IOException`) */
export class CsvMalformedLineException extends Error {
  constructor(
    message: string,
    readonly lineNumber: number,
    readonly context: string | null,
  ) {
    super(message);
    this.name = 'CsvMalformedLineException';
  }
}

// ---------------------------------------------------------------- com.opencsv.CSVReaderBuilder

/** `com.opencsv.CSVReaderBuilder` */
export class CSVReaderBuilder {
  private skipLines = 0;
  private separator = ',';
  private readonly lineValidators: LineValidator[] = [];
  private readonly rowValidators: RowValidator[] = [];

  constructor(private readonly reader: StringReader) {}

  withSkipLines(skipLines: number): CSVReaderBuilder {
    this.skipLines = Math.max(skipLines, 0);
    return this;
  }

  /** `CSVParserBuilder.withSeparator` */
  withSeparator(separator: string): CSVReaderBuilder {
    this.separator = separator;
    return this;
  }

  withLineValidator(lineValidator: LineValidator): CSVReaderBuilder {
    this.lineValidators.push(lineValidator);
    return this;
  }

  withRowValidator(rowValidator: RowValidator): CSVReaderBuilder {
    this.rowValidators.push(rowValidator);
    return this;
  }

  build(): CSVReader {
    return new CSVReader(
      this.reader,
      this.skipLines,
      [...this.lineValidators],
      [...this.rowValidators],
      new CSVParser(this.separator),
    );
  }
}

// ---------------------------------------------------------------- com.opencsv.CSVReader

/** `com.opencsv.CSVReader` */
export class CSVReader {
  private readonly lines: string[];
  private linesRead = 0;
  private linesSkipped = false;

  /** NOTE(port): use `CSVReaderBuilder`. */
  constructor(
    reader: StringReader,
    private readonly skipLines: number,
    private readonly lineValidators: readonly LineValidator[],
    private readonly rowValidators: readonly RowValidator[],
    private readonly parser: CSVParser,
  ) {
    const text = reader.s;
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

  readNext(): string[] | null {
    let result: string[] | null = null;
    const lastSuccessfulLineRead = this.linesRead + 1;
    do {
      const nextLine = this.getNextLine();
      if (nextLine == null) {
        if (this.parser.isPending()) {
          throw new CsvMalformedLineException(
            `Unterminated quoted field at end of CSV line. Beginning of lost text: [${this.parser.getPendingText()}]`,
            lastSuccessfulLineRead,
            this.parser.getPendingText(),
          );
        }
        return this.validateResult(result);
      }
      const r = this.parser.parseLineMulti(nextLine);
      if (r.length > 0) {
        result = result == null ? r : [...result, ...r];
      }
    } while (this.parser.isPending());
    return this.validateResult(result);
  }

  private getNextLine(): string | null {
    if (!this.linesSkipped) {
      // skipped lines are read raw (not parsed, not validated)
      this.linesRead = Math.min(this.skipLines, this.lines.length);
      this.linesSkipped = true;
    }
    const nextLine = this.linesRead < this.lines.length ? this.lines[this.linesRead++]! : null;
    if (nextLine != null) {
      for (const validator of this.lineValidators) validator.validate(nextLine);
    }
    return nextLine;
  }

  private validateResult(result: string[] | null): string[] | null {
    if (result != null) {
      for (const validator of this.rowValidators) validator.validate(result);
    }
    return result;
  }
}

// ---------------------------------------------------------------- com.opencsv.CSVParser

/** `com.opencsv.CSVParser` with the default settings (see the file header). */
export class CSVParser {
  constructor(private readonly separator: string = ',') {}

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

  getPendingText(): string {
    return this.pending ?? '';
  }

  parseLineMulti(nextLine: string): string[] {
    return this.parseLine(nextLine, true);
  }

  parseLine(nextLine: string, multi = false): string[] {
    if (!multi && this.pending != null) {
      this.pending = null;
    }

    const tokensOnThisLine: string[] = [];
    let out = '';
    let i = 0;
    let inQuotes = false;
    if (this.pending != null) {
      out += this.pending;
      this.pending = null;
      inQuotes = !this.ignoreQuotations;
    }

    while (i < nextLine.length) {
      const c = nextLine[i++];
      if (c === this.escape) {
        if (!this.strictQuotes) {
          // Escape character can only be in a field, so we need to set this to true.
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
        this.inField = false;
      } else {
        if (!this.strictQuotes || (inQuotes && !this.ignoreQuotations)) {
          out += c;
          this.inField = true;
        }
      }
    }

    // line is done - check status
    if (inQuotes && !this.ignoreQuotations) {
      if (multi) {
        // continuing a quoted section, re-append newline
        out += '\n';
        this.pending = out;
        return tokensOnThisLine; // this partial content is not to be added to field list yet
      } else {
        throw new CsvMalformedLineException('Un-terminated quoted field at end of CSV line', 0, out);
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
