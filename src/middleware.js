import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET_KEY = process.env.JWT_SECRET || 'f4a7c8d9e2b1456a89c0123456789abcdef0123456789abcdef0123456789abcdef0';
const key = new TextEncoder().encode(SECRET_KEY);
const COOKIE_NAME = 'dispensary_session';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/patients',
  '/appointments',
  '/reception',
  '/doctors',
  '/consultations',
  '/pharmacy',
  '/laboratory',
  '/billing',
  '/finance',
  '/procurement',
  '/hr',
  '/assets',
  '/operations',
  '/crm',
  '/reports',
  '/administration',
  '/settings',
];

export async function middleware(request) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(COOKIE_NAME)?.value;

  let isValidSession = false;

  if (sessionCookie) {
    try {
      await jwtVerify(sessionCookie, key, { algorithms: ['HS256'] });
      isValidSession = true;
    } catch {
      isValidSession = false;
    }
  }

  // Never force redirect away from /login so users are never trapped in a redirect loop
  if (pathname === '/login') {
    return NextResponse.next();
  }

  // Redirect root '/' to /dashboard if valid session, otherwise to /login
  if (pathname === '/') {
    if (isValidSession) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Allow public access to setup and password recovery
  if (pathname.startsWith('/setup') || pathname.startsWith('/forgot-password') || pathname.startsWith('/reset-password')) {
    return NextResponse.next();
  }

  // Protect all ERP functional routes
  const isProtected = PROTECTED_PREFIXES.some(prefix => pathname.startsWith(prefix));
  if (isProtected) {
    if (!isValidSession) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api routes
     * - _next/static
     * - _next/image
     * - favicon.ico
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
