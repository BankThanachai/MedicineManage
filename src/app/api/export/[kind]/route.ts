import { thDateTime } from '@/lib/dates';
import { drugReport, movementReport, stockReport } from '@/lib/export/data';
import { toPdf } from '@/lib/export/pdf';
import { toXlsx } from '@/lib/export/xlsx';
import { badRange, ids, kindOf, range } from '@/lib/params';
import { allowed } from '@/lib/session';

const fail = (status: number, text: string) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const user = await allowed('export');
  if (!user) return fail(403, 'ไม่มีสิทธิ์ export หรือออกจากระบบแล้ว');
  const { kind } = await params, q = Object.fromEntries(new URL(req.url).searchParams), format = q.format;
  if (format !== 'pdf' && format !== 'xlsx') return fail(400, 'ไม่รู้จักชนิดไฟล์');
  const { from, to } = range(q);
  if (badRange(from, to)) return fail(400, 'วันที่เริ่มต้องไม่เกินวันที่สิ้นสุด');
  const report = kind === 'movements' ? await movementReport({ from, to, drugIds: ids(q.drugs) })
    : kind === 'drug' ? await drugReport({ from, to, id: ids(q.id)[0] ?? 0, kind: kindOf(q.type) })
    : kind === 'stock' ? await stockReport(q.show === 'near') : null;
  if (!report) return fail(404, 'ไม่พบรายงานนี้');
  const printed = `พิมพ์ ${thDateTime(new Date())}`;
  try {
    const file = format === 'pdf' ? await toPdf(report, `${printed}\nโดย ${user.username}`) : await toXlsx(report, `${printed} โดย ${user.username}`);
    return new Response(new Uint8Array(file), {
      headers: {
        'content-type': format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'content-disposition': `attachment; filename="report.${format}"; filename*=UTF-8''${encodeURIComponent(`${report.file}.${format}`)}`,
        'cache-control': 'no-store',
      },
    });
  } catch (e) {
    console.error(e);
    return fail(500, format === 'pdf' ? 'สร้าง PDF ไม่สำเร็จ ตรวจว่าเครื่อง server มี Google Chrome (ดู CHROME_PATH ใน .env)' : 'สร้าง Excel ไม่สำเร็จ ลองอีกครั้ง');
  }
}
