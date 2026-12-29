'use client';
import { Button } from '@/components/button';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="empty" role="alert"><h2>เปิดหน้านี้ไม่สำเร็จ</h2><p style={{ margin: '4px 0 20px' }}>ระบบอาจเชื่อมต่อฐานข้อมูลไม่ได้</p><Button onClick={reset}>ลองอีกครั้ง</Button></div>;
}
