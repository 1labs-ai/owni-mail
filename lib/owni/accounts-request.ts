// Owni's change to Bulwark Webmail, 31 December 2026.
// Asks Owni Accounts from this server with the person's own sign-in. The token never goes to the browser.
import type { NextRequest } from "next/server";
import { getStalwartCredentials } from "@/lib/stalwart/credentials";

/** Accounts' answer; a status without one when it could not be asked. OWNI_ACCOUNTS_URL switches this on; the operator sets it, so it is a trusted address. */
export async function askAccounts(request: NextRequest, path: string, params: Record<string, string>): Promise<Response | number> {
  const base = process.env.OWNI_ACCOUNTS_URL;
  if (!base) return 404;
  const signIn = await getStalwartCredentials(request);
  // Only a sign-in through Accounts has a token, and only the configured mail server's sign-in is one of ours.
  if (!signIn?.trusted || !signIn.authHeader.startsWith("Bearer ")) return 401;
  try {
    return await fetch(new URL(path + "?" + new URLSearchParams({ product: "mail", ...params }), base), {
      headers: { Authorization: signIn.authHeader }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
  } catch {
    return 503;
  }
}

/** Accounts' refusals, passed on; anything unexpected counts as "cannot tell now". */
export const refusal = (status: number) => new Response(null, { status: [401, 403, 404].includes(status) ? status : 503 });
