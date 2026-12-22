import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Cookie presence only; the real check (database) happens in the route handlers.
export function proxy(request: NextRequest) {
  if (request.cookies.has('b-ai-session')) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (pathname === '/api/auth/login' || pathname === '/login' || pathname === '/welcome') return NextResponse.next();
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/welcome', request.url));
}

export const config = {
  // The app icon and the welcome pictures must load before anyone is signed in.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|art/).*)'],
};
