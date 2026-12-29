'use client';
import { useTransition } from 'react';
import { markRead } from '@/app/actions';
import { Button } from '@/components/button';

export function ReadAll({ disabled }: { disabled: boolean }) {
  const [pending, start] = useTransition();
  return <Button disabled={disabled || pending} onClick={() => start(async () => { await markRead(); })}>อ่านทั้งหมดแล้ว</Button>;
}
export function ReturnLink({ id, unread, label }: { id: number; unread: boolean; label: string }) {
  return <Button theme="primary" size="sm" href={`/movements/new?type=return&item=${id}`} aria-label={label} onClick={() => { if (unread) void markRead([id]); }}>คืนยา</Button>;
}
