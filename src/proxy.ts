import { NextResponse, type NextRequest } from 'next/server';

// Only checks that a session cookie exists; every page, action and export checks
// the session itself and the user's permission on the server.
export function proxy(req: NextRequest) {
  if (req.cookies.get('mm_session')) return NextResponse.next();
  return NextResponse.redirect(new URL('/login', req.nextUrl));
}

export const config = { matcher: ['/((?!login|_next/|icon.svg).*)'] };
