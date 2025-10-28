import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { routeAccessMap } from "./lib/settings";
import { NextResponse } from "next/server";

const matchers = Object.keys(routeAccessMap).map((route) => ({
  matcher: createRouteMatcher([route]),
  allowedRoles: routeAccessMap[route],
}));

export default clerkMiddleware(async (auth, req) => {
  try {
    const { sessionClaims } = auth();

    // Defensive check — prevents crash if auth() fails or sessionClaims is undefined
    if (!sessionClaims) {
      console.warn("[middleware] No sessionClaims found — possibly unauthenticated or edge cold start");
      return NextResponse.next();
    }

    const role = (sessionClaims.publicMetadata as { role?: string })?.role;
    if (!role) {
      console.warn("[middleware] No role found in publicMetadata");
      return NextResponse.next();
    }

    // Role-based route protection
    for (const { matcher, allowedRoles } of matchers) {
      if (matcher(req)) {
        if (!allowedRoles.includes(role)) {
          console.log(`[middleware] Role '${role}' not allowed for route, redirecting.`);
          return NextResponse.redirect(new URL(`/${role}`, req.url));
        }
      }
    }

    return NextResponse.next();
  } catch (err) {
    console.error("[middleware] Failed:", err);
    // Fail-safe: prevent 500s in Vercel Edge runtime
    return NextResponse.next();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
