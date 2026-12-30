'use client';
import { useEffect } from 'react';

/** Turns off right click and the developer tools shortcuts. Only a deterrent: the browser's own menu still opens
 *  them, so nothing secret may ever be sent to the page. */
export function NoInspect() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    // long press on a phone also arrives here, and is needed for paste
    const menu = (e: MouseEvent) => { if ((e as PointerEvent).pointerType !== 'touch') e.preventDefault(); };
    // e.code is the key's place on the keyboard, so this also works while typing Thai
    const key = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.code === 'F12' || (mod && (e.shiftKey || e.altKey) && ['KeyI', 'KeyJ', 'KeyC', 'KeyK', 'KeyE', 'KeyU'].includes(e.code)) || (mod && e.code === 'KeyU')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    addEventListener('contextmenu', menu, true);
    addEventListener('keydown', key, true);
    return () => { removeEventListener('contextmenu', menu, true); removeEventListener('keydown', key, true); };
  }, []);
  return null;
}
