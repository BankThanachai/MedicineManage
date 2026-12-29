'use client';
import { useState } from 'react';
import { Button } from '@/components/button';

/** Downloads the report with the filters on screen; `href` is the export address without the file type. */
export function ExportButtons({ href }: { href: string }) {
  const [busy, setBusy] = useState(''), [error, setError] = useState('');
  const get = async (format: 'pdf' | 'xlsx') => {
    setBusy(format);
    setError('');
    try {
      const res = await fetch(`${href}${href.includes('?') ? '&' : '?'}format=${format}`);
      if (!res.ok || res.redirected) throw new Error(res.headers.get('content-type')?.startsWith('text/plain') ? await res.text() : 'สร้างไฟล์ไม่สำเร็จ ลองอีกครั้ง');
      const name = /filename\*=UTF-8''([^;]+)/.exec(res.headers.get('content-disposition') ?? '')?.[1];
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = name ? decodeURIComponent(name) : `report.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setError(e instanceof TypeError ? 'เชื่อมต่อระบบไม่ได้ ลองอีกครั้ง' : (e as Error).message);
    }
    setBusy('');
  };
  return (
    <>
      <span className="err" role="alert">{error}</span>
      <Button disabled={!!busy} onClick={() => get('pdf')}>{busy === 'pdf' ? 'กำลังสร้าง PDF…' : 'Export PDF'}</Button>
      <Button theme="primary" disabled={!!busy} onClick={() => get('xlsx')}>{busy === 'xlsx' ? 'กำลังสร้าง Excel…' : 'Export Excel'}</Button>
    </>
  );
}
