import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  canAccessPortfoliosArea,
} from "@/lib/auth/roles";
import { hasPermission } from "@/lib/auth/permissions";
import { sessionMayAccessPath, safeSessionNextPath } from "@/lib/auth/route-access";
import { defaultSessionPath } from "@/lib/auth/area-access";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session-edge";
import {
  ACCOUNTS_GATE_COOKIE,
  ACCOUNTS_JUST_UNLOCKED_COOKIE,
  isAccountsClientNavigation,
  isAccountsSectionPath,
  isAccountsUnlockPath,
  verifyAccountsGateToken,
} from "@/lib/auth/accounts-gate-token";
import { isDemoMode } from "@/lib/demo/mode";
import { isPublicPath, publicRewriteFor } from "@/lib/auth/public-paths";
import {
  AUTH_PATHS,
  isAuthPath,
  isRecoveryPath,
  noAccessRedirectPath,
  shouldCheckSessionFreshness,
} from "@/lib/auth/middleware-paths";

function clearAccountsGateCookies(res: NextResponse) {
  res.cookies.delete(ACCOUNTS_GATE_COOKIE);
  res.cookies.delete(ACCOUNTS_JUST_UNLOCKED_COOKIE);
}

/** Al salir de Cuentas se olvida el código. El prefetch no cuenta. */
function applyAccountsGateCookiePolicy(
  request: NextRequest,
  res: NextResponse,
) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) return res;

  const isPrefetch = request.headers.get("next-router-prefetch") === "1";
  if (!isAccountsSectionPath(pathname) && !isPrefetch) {
    clearAccountsGateCookies(res);
    return res;
  }

  if (
    isAccountsSectionPath(pathname) &&
    !isAccountsUnlockPath(pathname) &&
    !isAccountsClientNavigation(request) &&
    request.cookies.get(ACCOUNTS_JUST_UNLOCKED_COOKIE)?.value
  ) {
    res.cookies.delete(ACCOUNTS_JUST_UNLOCKED_COOKIE);
  }

  return res;
}

function respond(request: NextRequest, res: NextResponse) {
  return applyAccountsGateCookiePolicy(request, res);
}

function redirectToAccountsUnlock(request: NextRequest, pathname: string) {
  const url = new URL("/accounts/acceso", request.url);
  if (pathname !== "/accounts") {
    url.searchParams.set("next", pathname);
  }
  return NextResponse.redirect(url);
}

/** La consulta a Postgres vive en una ruta Node. El Edge no puede importar `pg`. */
async function sessionCookieIsStale(request: NextRequest): Promise<boolean> {
  try {
    const checkUrl = request.nextUrl.clone();
    checkUrl.pathname = "/api/auth/session-current";
    checkUrl.search = "";
    const check = await fetch(checkUrl, {
      headers: { cookie: request.headers.get("cookie") ?? "" },
      cache: "no-store",
    });
    return check.status === 401 && check.headers.get("x-session-stale") === "1";
  } catch {
    return false;
  }
}

/** Sin permiso: vuelve al destino con `?aviso=sin-acceso` para que el panel muestre el motivo. */
function redirectNoAccess(request: NextRequest, target: string) {
  return respond(request, NextResponse.redirect(new URL(noAccessRedirectPath(target), request.url)));
}

function redirectToLoginClearStaleSession(
  request: NextRequest,
  pathname: string,
) {
  const loginUrl = new URL("/login", request.url);
  if (!AUTH_PATHS.includes(pathname)) {
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
  }
  const res = NextResponse.redirect(loginUrl);
  res.cookies.delete(SESSION_COOKIE);
  clearAccountsGateCookies(res);
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  if (isPublicPath(pathname) || isRecoveryPath(pathname)) {
    return respond(request, NextResponse.next());
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // En la demo nadie se da de baja: se evita el pedido extra a otra función en cada carga.
  if (
    session &&
    !isDemoMode() &&
    shouldCheckSessionFreshness(pathname, request) &&
    (await sessionCookieIsStale(request))
  ) {
    if (isAuthPath(pathname)) {
      // Se muestra el ingreso sin la cookie vieja y sin perder `next`.
      const res = NextResponse.next();
      res.cookies.delete(SESSION_COOKIE);
      clearAccountsGateCookies(res);
      return res;
    }
    return redirectToLoginClearStaleSession(request, pathname);
  }

  if (session && isAuthPath(pathname)) {
    return respond(request, NextResponse.redirect(new URL(safeSessionNextPath(session, request.nextUrl.searchParams.get("next")), request.url)));
  }

  const publicPath = publicRewriteFor(pathname, Boolean(session));
  if (publicPath) {
    return respond(request, NextResponse.rewrite(new URL(publicPath, request.url)));
  }

  if (!session && !AUTH_PATHS.includes(pathname)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return respond(request, NextResponse.redirect(loginUrl));
  }

  if (
    pathname.startsWith("/users") &&
    session &&
    !hasPermission(session, "route.users")
  ) {
    return redirectNoAccess(request, defaultSessionPath(session));
  }

  if (session && isAccountsSectionPath(pathname)) {
    if (!canAccessPortfoliosArea(session)) {
      return redirectNoAccess(request, defaultSessionPath(session));
    }
    if (!isAccountsUnlockPath(pathname)) {
      const gate = request.cookies.get(ACCOUNTS_GATE_COOKIE)?.value;
      const unlocked = gate
        ? await verifyAccountsGateToken(gate, session.sub)
        : false;
      if (!unlocked) {
        return respond(request, redirectToAccountsUnlock(request, pathname));
      }
      const justUnlocked = Boolean(
        request.cookies.get(ACCOUNTS_JUST_UNLOCKED_COOKIE)?.value,
      );
      // F5, nueva pestaña o URL: el código vale solo para esta visita a Cuentas.
      if (!isAccountsClientNavigation(request) && !justUnlocked) {
        const res = redirectToAccountsUnlock(request, pathname);
        clearAccountsGateCookies(res);
        return res;
      }
    }
  }

  if (
    session &&
    !hasPermission(session, "route.accounts_new") &&
    (pathname === "/accounts/new" || pathname.startsWith("/accounts/new/"))
  ) {
    return redirectNoAccess(request, "/accounts");
  }

  if (
    session &&
    !hasPermission(session, "route.accounts_tabla") &&
    (pathname === "/accounts/tabla" || pathname.startsWith("/accounts/tabla/"))
  ) {
    return redirectNoAccess(request, "/accounts");
  }

  /** Ya no existe ficha por slug (/accounts/deportes, etc.): solo lista y vista tabular. */
  if (session) {
    const oneSeg = pathname.match(/^\/accounts\/([^/]+)$/);
    if (oneSeg) {
      const seg = oneSeg[1];
      if (seg !== "new" && seg !== "tabla" && seg !== "portfolio" && seg !== "acceso") {
        return respond(
          request,
          NextResponse.redirect(new URL("/accounts/tabla", request.url)),
        );
      }
    }
  }

  if (
    session &&
    !canAccessPortfoliosArea(session) &&
    pathname.startsWith("/accounts")
  ) {
    return redirectNoAccess(request, defaultSessionPath(session));
  }

  if (session && !sessionMayAccessPath(session, pathname)) {
    return redirectNoAccess(request, defaultSessionPath(session));
  }

  return respond(request, NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
