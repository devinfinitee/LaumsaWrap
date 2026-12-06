export type CsvColumn<T> = {
  header: string;
  value: (row: T) => string | number | null | undefined;
};

/**
 * RFC 4180 CSV with two protections that matter for exports opened in Excel:
 * a BOM so UTF-8 names render correctly, and a leading apostrophe on cells that
 * begin with a formula character, so a student name cannot execute in a
 * spreadsheet.
 */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const escape = (raw: string | number | null | undefined): string => {
    let value = raw === null || raw === undefined ? "" : String(raw);
    if (/^[=+\-@\t\r]/.test(value)) value = `'${value}`;
    if (/[",\r\n]/.test(value)) value = `"${value.replace(/"/g, '""')}"`;
    return value;
  };

  const header = columns.map((column) => escape(column.header)).join(",");
  const body = rows.map((row) =>
    columns.map((column) => escape(column.value(row))).join(","),
  );

  return `\uFEFF${[header, ...body].join("\r\n")}\r\n`;
}

export function csvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
