import { Button } from '@/components/button';
export default function NotFound() {
  return <div className="empty"><h2>ไม่พบหน้านี้</h2><p style={{ margin: '4px 0 20px' }}>รายการอาจถูกย้าย หรือลิงก์ไม่ถูกต้อง</p><Button href="/">กลับหน้าภาพรวม</Button></div>;
}
