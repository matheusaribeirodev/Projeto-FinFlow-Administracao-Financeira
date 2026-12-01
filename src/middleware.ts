import { NextResponse, type NextRequest } from "next/server";

/** Protege a área logada: sem cookie de sessão → /login */
export function middleware(req: NextRequest) {
  const hasSession = req.cookies.has("ff_session");
  const { pathname } = req.nextUrl;

  if (pathname === "/login") {
    return hasSession ? NextResponse.redirect(new URL("/dashboard", req.url)) : NextResponse.next();
  }
  if (!hasSession) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
