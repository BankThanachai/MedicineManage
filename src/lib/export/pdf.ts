import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { minus, signed } from '@/lib/options';
import type { Report, Sheet } from './data';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Sarabun is embedded, so the file looks the same without internet or the font installed. */
let fonts: Promise<string> | undefined;
const loadFonts = async () => {
  const dir = path.join(process.cwd(), 'node_modules/@fontsource/sarabun/files');
  const face = async (set: string, weight: number, range: string) => {
    const data = await readFile(path.join(dir, `sarabun-${set}-${weight}-normal.woff2`), 'base64');
    return `@font-face{font-family:Sarabun;font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2');unicode-range:${range}}`;
  };
  const TH = 'U+0E01-0E5B,U+200C-200D,U+25CC';
  return (await Promise.all([400, 600, 700].flatMap((w) => [face('latin', w, 'U+0-0E00,U+2000-200B,U+2010-20FF,U+2212'), face('thai', w, TH)]))).join('');
};

function table(s: Sheet) {
  const sum = s.columns.reduce((t, c) => t + c.width, 0);
  const row = (cells: Sheet['rows'][number], tag = 'td') => `<tr>${cells.map((v, i) => {
    const c = s.columns[i], text = typeof v === 'number' ? (c.signed ? signed(v) : minus(v)) : v;
    return `<${tag} class="${c.align ?? 'left'}${typeof v === 'number' && v < 0 ? ' neg' : ''}">${esc(text)}</${tag}>`;
  }).join('')}</tr>`;
  const head = `<tr>${s.columns.map((c) => `<th class="${c.align ?? 'left'}" style="width:${(c.width / sum) * 100}%">${esc(c.label)}</th>`).join('')}</tr>`;
  const body = s.rows.length ? s.rows.map((r) => row(r)).join('') + (s.total ? row(s.total).replace('<tr>', '<tr class="total">') : '') : `<tr><td colspan="${s.columns.length}" class="center">${esc(s.empty)}</td></tr>`;
  return `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

export function toHtml(report: Report, printed: string, fontCss = '') {
  const hospital = process.env.HOSPITAL_NAME ? `<div>${esc(process.env.HOSPITAL_NAME)} · กลุ่มการพยาบาล</div>` : '';
  const sign = (who: string) => `<div>ลงชื่อ ......................................... ${who}<br>(......................................................)<br>วันที่ ......../......../........</div>`;
  return `<!doctype html><html lang="th"><meta charset="utf-8"><title>${esc(report.title)}</title><style>${fontCss}
body{margin:0;color:#0F172A;font:14px/1.5 Sarabun,sans-serif}
header{display:flex;justify-content:space-between;gap:24px;margin-bottom:18px}h1{margin:2px 0 0;font-size:21px;line-height:1.35;font-weight:700}h2{margin:18px 0 6px;font-size:16px;break-after:avoid}
.meta{flex:none;text-align:right;font-size:13px}.period{font-size:15px;margin-top:2px}
table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{padding:5px 7px;border-bottom:1px solid #CBD2DA;overflow-wrap:anywhere;vertical-align:top;font-variant-numeric:tabular-nums}
th{border-bottom:1.5px solid #0F172A;font-weight:600}tr{break-inside:avoid}.total td{border-top:1.5px solid #0F172A;border-bottom:0;font-weight:700}
.left{text-align:left}.center{text-align:center}.right{text-align:right}.neg{color:#C0261C}
.sign{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:44px;font-size:15px;line-height:1.9;text-align:center;break-inside:avoid}
</style><header><div>${hospital}<h1>${esc(report.title)}<br>หอผู้ป่วยศัลยกรรมหญิง</h1><div class="period">${esc(report.period)}</div></div><div class="meta">${printed.split('\n').map(esc).join('<br>')}</div></header>
${report.pdf.map((s, i) => `<section><h2>${report.pdf.length > 1 ? `${i + 1}. ` : ''}${esc(s.title)}</h2>${table(s)}</section>`).join('')}
<div class="sign">${sign('ผู้จัดทำ')}${sign('หัวหน้าหอผู้ป่วย')}</div></html>`;
}

/** One browser at a time: several at once could use up the memory of a small server. */
let last: Promise<unknown> = Promise.resolve();
export function toPdf(report: Report, printed: string): Promise<Buffer> {
  const next = last.then(() => print(report, printed));
  last = next.catch(() => {});
  return next;
}

async function print(report: Report, printed: string): Promise<Buffer> {
  const html = toHtml(report, printed, await (fonts ??= loadFonts()));
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  try {
    const page = await (await browser.newContext({ javaScriptEnabled: false, offline: true })).newPage();
    await page.setContent(html, { waitUntil: 'load' });
    return await page.pdf({
      format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '16mm', left: '15mm', right: '15mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;padding:0 15mm;font:9px sans-serif;color:#475569;text-align:right"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    });
  } finally {
    await browser.close();
  }
}
