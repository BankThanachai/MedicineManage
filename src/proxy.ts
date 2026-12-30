import { NextResponse, type NextRequest } from 'next/server';

// Only checks that a session cookie exists; every page, action and export checks
// the session itself and the user's permission on the server.
export function proxy(req: NextRequest) {
  const open = req.nextUrl.pathname === '/login';
  if (!open && !req.cookies.get('mm_session')) return NextResponse.redirect(new URL('/login', req.nextUrl));

  // Only scripts that carry this request's nonce may run. Next adds it to its own scripts when it sees this header.
  const nonce = btoa(crypto.randomUUID());
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  const headers = new Headers(req.headers);
  headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', csp);
  return res;
}

export const config = { matcher: ['/((?!_next/|icon.svg).*)'] };
