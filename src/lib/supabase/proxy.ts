import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, missingSupabaseEnv } from "./env";

// Pages anyone may open without logging in.
const PUBLIC_PATHS = ["/login", "/forgot-password", "/auth"];

export async function updateSession(request: NextRequest) {
  // Friendly message instead of "Internal Server Error" when the setup isn't finished.
  const missing = missingSupabaseEnv();
  if (missing.length > 0) return setupIncompletePage(missing);

  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Verifies the login token and refreshes it when needed. Must run before anything else.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  // Button clicks / form saves ("server actions") are not redirected here: a redirect
  // would arrive as a broken response. Every action checks the login itself and sends
  // the user to the login page properly, and the database rules still apply.
  const isServerAction = request.method === "POST" && request.headers.has("next-action");

  if (!isLoggedIn && !isPublic && !isServerAction) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return copyCookies(response, NextResponse.redirect(loginUrl));
  }

  if (isLoggedIn && path === "/login") {
    const home = request.nextUrl.clone();
    home.pathname = "/dashboard";
    home.search = "";
    return copyCookies(response, NextResponse.redirect(home));
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((c) => to.cookies.set(c));
  to.headers.set("Cache-Control", "private, no-store");
  return to;
}

function setupIncompletePage(missing: string[]) {
  const items = missing.map((m) => `<li><code>${m.replace(/[<>&]/g, "")}</code></li>`).join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Setup incomplete</title>
<style>body{font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px}
main{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;max-width:520px}
code{background:#f1f5f9;padding:2px 6px;border-radius:6px}</style></head>
<body><main><h1 style="font-size:20px;margin-top:0">Almost there: setup incomplete</h1>
<p>The CRM is online but can't reach its database yet. These settings are missing or incorrect in Vercel
(Project &rarr; Settings &rarr; Environment Variables):</p><ul>${items}</ul>
<p>Add them, then redeploy (Deployments &rarr; &hellip; &rarr; Redeploy).</p></main></body></html>`;
  return new NextResponse(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
