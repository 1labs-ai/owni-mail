// Owni's change to Bulwark Webmail, 31 December 2026.
// The mail server fixes which mailboxes a device hears of when notifications are switched on.
// So Mail notes the organizations' mailboxes of that moment, and renews the registration when they have changed.
import type { IJMAPClient } from "@/lib/jmap/client-interface";
import { useAccountStore } from "@/stores/account-store";
import { useKnown } from "./known-suite";

const EMAIL_PUSH = "urn:ietf:params:jmap:emailpush", NOTED = "bulwark.push.organizations.v1.";

/**
 * The organizations' mailboxes the sign-in `login` opens, named or not: Accounts lists them and the mail server gives them.
 * Null while Accounts has not said, or for a sign-in that is not in use: then nothing is known, and nothing is renewed.
 */
export function pushedOrganizations(client: IJMAPClient, login: string | null, known = useKnown.getState().known): string | null {
  if (!login || !known || known.account !== login || login !== useAccountStore.getState().activeAccountId || !known.suite.mailboxesKnown) return null;
  const addresses = known.suite.mailboxes.filter((one) => one.shared).map((one) => one.address);
  if (!addresses.length) return "";
  return client.getSharedAccounts().filter((one) => addresses.includes(one.name.toLowerCase()) && client.hasAccountCapability(EMAIL_PUSH, one.id)).map((one) => one.id).sort().join(",");
}

/** Whether they are others than when this browser was registered. A registration from before this note counts as one without any. */
export const organizationsChanged = (accountId: string, now: string | null | undefined): boolean =>
  typeof now === "string" && now !== (localStorage.getItem(NOTED + accountId) ?? "");

/** For a new registration that works; null when it is not known what it holds. */
export function noteOrganizations(accountId: string, now: string | null | undefined): void {
  if (now) localStorage.setItem(NOTED + accountId, now); else localStorage.removeItem(NOTED + accountId);
}
