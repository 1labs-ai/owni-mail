// Owni's change to Bulwark Webmail, 31 December 2026.
import { NextResponse, type NextRequest } from "next/server";
import { noStore } from "@/lib/api/no-store";
import { askAccounts, refusal } from "@/lib/owni/accounts-request";
import { readSuite } from "@/lib/owni/suite";
import { readJsonCapped } from "@/lib/security/capped-body";

/** GET /api/owni/suite - the person's organizations, apps and mailboxes, for the organization box, the apps menu and the receiver of a mail.
 * Accounts says for each mailbox whether an organization's name may stand over it (`named`). */
export const GET = noStore(async function GET(request: NextRequest) {
  const [answer, boxes] = await Promise.all([askAccounts(request, "/api/suite/", {}), askAccounts(request, "/api/mailboxes/", {})]);
  if (typeof answer === "number") return refusal(answer);
  if (!answer.ok) return refusal(answer.status);
  try {
    return NextResponse.json(readSuite(await readJsonCapped(answer, 1024 * 1024),
      // Without the list of mailboxes the page works, it only names no organization.
      typeof boxes === "number" || !boxes.ok ? null : await readJsonCapped(boxes, 1024 * 1024).catch(() => null)));
  } catch {
    return refusal(503);
  }
});
