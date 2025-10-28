import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { routeAccessMap } from "./lib/settings";
import { NextResponse } from "next/server";

const matchers = Object.keys(routeAccessMap).map((route) => ({
  matcher: createRouteMatcher([route]),
  allowedRoles: routeAccessMap[route],
}));

console.log("[middleware] matchers:", matchers);

export default clerkMiddleware((auth, req) => {
  // if (isProtectedRoute(req)) auth().protect()

  const { sessionClaims } = auth();

  console.log("[middleware] sessionClaims:", sessionClaims);
  console.log("[middleware] publicMetadata:", sessionClaims?.publicMetadata);
  const role = (sessionClaims?.publicMetadata as { role?: string })?.role;
  console.log("[middleware] extracted role:", role);

  for (const { matcher, allowedRoles } of matchers) {
    if (matcher(req)) {
      if (!role) {
        console.warn("[middleware] No role found in publicMetadata, skipping redirect.");
        continue;
      }
      if (!allowedRoles.includes(role)) {
        console.log(`[middleware] Role '${role}' not allowed for route, redirecting.`);
        return NextResponse.redirect(new URL(`/${role}`, req.url));
      }
    }
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
