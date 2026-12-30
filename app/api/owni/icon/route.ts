// Owni's change to Bulwark Webmail, 31 December 2026.
import type { NextRequest } from "next/server";
import { refusal } from "@/lib/owni/accounts-request";
import { readTextCapped } from "@/lib/security/capped-body";

/** GET /api/owni/icon?product=<key>&dark=1 - a product's icon from Owni Accounts, where it is public. The icons are not part of this source. */
export async function GET(request: NextRequest) {
  const base = process.env.OWNI_ACCOUNTS_URL, product = request.nextUrl.searchParams.get("product") ?? "";
  if (!base || !/^[a-z][a-z-]{0,30}$/.test(product)) return refusal(404);
  try {
    const answer = await fetch(new URL(`/static/suite/icons/${product}${request.nextUrl.searchParams.has("dark") ? "-dark" : ""}.svg`, base), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!answer.ok) return refusal(answer.status);
    const drawing = await readTextCapped(answer, 64 * 1024);
    if (!drawing.trimStart().startsWith("<svg")) return refusal(503);
    // Opened by itself, a drawing must not be able to run anything here.
    return new Response(drawing, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
  } catch {
    return refusal(503);
  }
}
