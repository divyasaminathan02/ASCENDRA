import ExcelJS from 'exceljs';
import { buildCsv } from '../utils/csv.js';

/**
 * Generates sanitized CSV or XLSX buffers for College Admin and Super Admin reports.
 * Columns: [{ key: string, header: string }]
 */
export async function buildTabularExport({
  format = 'csv',
  sheetName = 'Report',
  columns = [],
  rows = [],
}) {
  const safeFormat = String(format).toLowerCase() === 'xlsx' ? 'xlsx' : 'csv';

  if (safeFormat === 'xlsx') {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'ASCENDRA';
    workbook.created = new Date();
    const sheet = workbook.addWorksheet(sheetName.slice(0, 31));
    sheet.columns = columns.map((col) => ({
      header: col.header,
      key: col.key,
      width: col.width || 24,
    }));

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };

    for (const row of rows) {
      const normalized = {};
      for (const col of columns) {
        const val = row[col.key];
        normalized[col.key] = val === null || val === undefined ? 'Not Available' : val;
      }
      sheet.addRow(normalized);
    }

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return {
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      extension: 'xlsx',
      buffer,
    };
  }

  const headers = columns.map((c) => c.header);
  const csvRows = rows.map((row) =>
    columns.map((c) => {
      const val = row[c.key];
      return val === null || val === undefined ? 'Not Available' : val;
    })
  );
  const csvText = buildCsv(headers, csvRows);
  return {
    contentType: 'text/csv; charset=utf-8',
    extension: 'csv',
    buffer: Buffer.from(csvText, 'utf8'),
  };
}
