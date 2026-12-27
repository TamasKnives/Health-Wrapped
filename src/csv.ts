// Xiaomi stores JSON in quoted CSV fields. Preserve embedded commas, newlines
// and doubled quotes even when a stream chunk splits an escape sequence.
export class CsvReader {
  private fields: string[] = [];
  private field = '';
  private quoted = false;
  private afterQuote = false;
  private delimiter = ',';
  private firstRow = true;

  constructor(private readonly consume: (row: string[]) => void) {}

  private finishField() {
    this.fields.push(this.field);
    this.field = '';
    if (this.fields.length > 512) throw Error('format');
  }

  private finishRow() {
    if (!this.field && !this.fields.length) return;
    this.finishField();
    this.consume(this.fields);
    this.firstRow = false;
    this.fields = [];
  }

  push(chunk: string) {
    for (const char of chunk) {
      if (this.field.length > 8 * 1024 * 1024) throw Error('size');
      if (this.afterQuote) {
        this.afterQuote = false;
        if (char === '"') {
          this.field += '"';
          continue;
        }
        this.quoted = false;
      }
      if (this.quoted) {
        if (char === '"') this.afterQuote = true;
        else this.field += char;
        continue;
      }
      if (this.firstRow && !this.fields.length && (char === ';' || char === '\t')) {
        this.delimiter = char;
      }
      if (char === this.delimiter) this.finishField();
      else if (char === '\n' || char === '\r') this.finishRow();
      else if (char === '"' && !this.field) this.quoted = true;
      else this.field += char;
    }
  }

  finish() {
    if (this.quoted && !this.afterQuote) throw Error('format');
    this.finishRow();
  }
}

export function headerNames(fields: string[]) {
  return fields.map((field) => field.trim().toLowerCase().replace(/[_ ]/g, ''));
}

export function isFitnessHeader(names: string[]) {
  return (
    ['key', 'time', 'value'].every((name) => names.includes(name)) &&
    ['sid', 'uid', 'updatetime', 'tag', 'category'].some((name) => names.includes(name))
  );
}
