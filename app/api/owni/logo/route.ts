// Owni's change to Bulwark Webmail, 31 December 2026.
import type { NextRequest } from "next/server";
import { noStore } from "@/lib/api/no-store";
import { askAccounts, refusal } from "@/lib/owni/accounts-request";
import { ORGANIZATION_ID } from "@/lib/owni/suite";
import { readBodyCapped } from "@/lib/security/capped-body";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** GET /api/owni/logo?organization=<id> - an organization's logo. Accounts decides on each request who may see it. */
export const GET = noStore(async function GET(request: NextRequest) {
  const organization = request.nextUrl.searchParams.get("organization") ?? "";
  if (!ORGANIZATION_ID.test(organization)) return refusal(404);
  const answer = await askAccounts(request, "/api/organization-logo/", { organization });
  if (typeof answer === "number") return refusal(answer);
  if (!answer.ok) return refusal(answer.status);
  try {
    const picture = await readBodyCapped(answer, 2 * 1024 * 1024);
    if (!picture || !PNG.every((byte, at) => new Uint8Array(picture)[at] === byte)) return refusal(503);
    return new Response(picture, { headers: { "Content-Type": "image/png", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" } });
  } catch {
    return refusal(503);
  }
});
