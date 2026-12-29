import ExcelJS from 'exceljs';
import { HOSPITAL_SYSTEM } from '@/lib/options';
import type { Report } from './data';

export async function toXlsx(report: Report, printed: string): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  for (const s of report.xlsx) {
    const ws = book.addWorksheet(s.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 5 }], pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    ws.columns = s.columns.map((c) => ({ width: Math.max(10, c.width * 1.15) }));
    ws.addRow([`${report.title} ${HOSPITAL_SYSTEM.replace('คลังยา', '')}`]).font = { bold: true, size: 14 };
    ws.addRow([s.title.includes(' ณ ') ? s.title : `${s.title} · ${report.period}`]);
    ws.addRow([printed]).font = { color: { argb: 'FF475569' } };
    ws.addRow([]);
    const head = ws.addRow(s.columns.map((c) => c.label));
    for (const r of s.rows) ws.addRow(r);
    if (!s.rows.length) ws.addRow([s.empty]);
    const total = s.total && ws.addRow(s.total);
    s.columns.forEach((c, i) => {
      ws.getColumn(i + 1).eachCell((cell, n) => {
        if (n < 5) return;
        cell.alignment = { horizontal: c.align ?? 'left' };
        // negatives in red, as on screen
        if (typeof cell.value === 'number') cell.numFmt = c.signed ? '+#,##0;[Red]-#,##0;0' : '#,##0;[Red]-#,##0;0';
      });
    });
    head.font = { bold: true };
    head.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F3F6' } }; c.border = { bottom: { style: 'thin' } }; });
    if (total) { total.font = { bold: true }; total.eachCell((c) => { c.border = { top: { style: 'thin' } }; }); }
    if (s.rows.length) ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + s.rows.length, column: s.columns.length } };
  }
  return Buffer.from(await book.xlsx.writeBuffer());
}
