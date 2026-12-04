import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Pages anyone can open without being signed in.
// /api/stripe/webhook is called by Stripe, which has no sign-in. It proves who it
// is with a signature instead (checked inside the route).
// /api/cron/purge-photos is Vercel's daily clean-up: it takes no input and only deletes the
// photos of jobs that are already closed.
// "/" is the public storefront (signed-in people are redirected from it by the page itself),
// and "/terms" and "/privacy" are its legal pages. "/demo" is the self-playing app tour: it
// uses made-up sample data and never reads the database.
const PUBLIC_PATHS = ["/", "/demo", "/terms", "/privacy", "/login", "/signup", "/forgot-password", "/auth", "/api/stripe/webhook", "/api/cron/purge-photos"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

// Runs on every request: refreshes the session cookies if they are about to
// expire, and sends signed-out visitors to /login.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getUser() checks the token with Supabase, so a forged cookie won't pass.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && !isPublic(pathname) && pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "not_signed_in" }, { status: 401 });
  }

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (user && (pathname === "/login" || pathname === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
