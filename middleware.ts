import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "fw_admin";

/**
 * Bounces signed-out visitors away from the admin shell. This is a convenience
 * gate only: the admin layout and every admin action re-check the role on the
 * server. The cookie's signature is verified here, but the account is not read
 * from the database, so the edge runtime stays fast.
 */
async function hasSessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;

  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  if (secret.length < 32) return false;

  try {
    await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ["HS256"],
    });
    return true;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isAuthPage = path === "/admin/login" || path === "/admin/signup";
  const devBypass =
    process.env.NODE_ENV !== "production" &&
    process.env.DEV_ADMIN_BYPASS === "true";

  const signedIn = await hasSessionToken(
    request.cookies.get(COOKIE_NAME)?.value,
  );

  if (!signedIn && !isAuthPage && !devBypass) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/admin/login";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (signedIn && isAuthPage) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/admin";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
