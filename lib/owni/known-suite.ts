// Owni's change to Bulwark Webmail, 31 December 2026.
// What Accounts said last, for every part of Mail that must know whether an organization's mailbox is open.
import { create } from "zustand";
import type { Mailbox } from "@/lib/jmap/types";
import { useAccountStore } from "@/stores/account-store";
import { namedMailbox, organizationMailboxes, type NamedMailbox, type Suite } from "./suite";

export type Known = { account: string | null; address: string; suite: Suite; asked: string | null; slot: number | null } | null;
export const useKnown = create<{ known: Known }>(() => ({ known: null }));

// Kept for this tab, and for a window it opens: a reload while Accounts is away must not write from the person's address.
const KEPT = "owni_suite";
export function setKnown(known: Known) {
  try { if (known) sessionStorage.setItem(KEPT, JSON.stringify(known)); else sessionStorage.removeItem(KEPT); } catch { /* Only not kept. */ }
  useKnown.setState({ known });
}
export function restoreKnown(account: string | null) {
  if (useKnown.getState().known?.account === account) return;
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "null") as Known;
    if (kept && kept.account === account && Array.isArray(kept.suite?.mailboxes)) useKnown.setState({ known: kept });
  } catch { /* Accounts is asked anyway. */ }
}

/** The organization's own mailbox with this address, for the active sign-in; null for the person's own and for any mailbox without a name. */
export function namedMailboxAt(address: string | null | undefined, known = useKnown.getState().known): NamedMailbox | null {
  return address && known && known.account === useAccountStore.getState().activeAccountId ? namedMailbox(known.suite, address) : null;
}

/** Whether an address is offered in From: inside an organization's mailbox only its own, in the person's own none of an organization's mailbox. */
export function offeredFrom(address: string, box: NamedMailbox | null, known = useKnown.getState().known): boolean {
  const one = address.toLowerCase();
  if (box) return box.addresses.includes(one);
  return !known || known.account !== useAccountStore.getState().activeAccountId || !known.suite.mailboxes.some((other) => namedMailbox(known.suite, other.address)?.addresses.includes(one));
}
/**
 * In the Owni Mac app the square at its top left says which organization is open, so Mail offers no other one.
 * Only while the open mailbox is that organization's: else there must be a way to it.
 */
export function appChooses(known: Known, open: string | null, agent = typeof navigator === "undefined" ? "" : navigator.userAgent): boolean {
  const asked = known?.asked?.toLowerCase();
  if (!asked || !/\bOwniMac\//.test(agent)) return false;
  return (organizationMailboxes(known!.suite).find((one) => one.organization.id.toLowerCase() === asked)?.organization.id ?? null) === open;
}

/** The inboxes of the organizations' own mailboxes the person opens, with the unread mail in each. Empty while no mailbox has a name. */
export function namedInboxes(mailboxes: Mailbox[], known = useKnown.getState().known): { accountId: string; address: string; unread: number }[] {
  return mailboxes.flatMap((one) => {
    const box = one.isShared && one.role === "inbox" && one.accountId ? namedMailboxAt(one.accountName, known) : null;
    return box ? [{ accountId: one.accountId!, address: box.address, unread: one.unreadEmails || 0 }] : [];
  });
}

export type Shown = { mailboxes: Mailbox[]; selectedMailbox: string; selectedKeyword: string | null; scheduledAccountScope: string | null; viewingAccountId: string | null };
/** The shared mailbox whose folder is open; undefined in the person's own, in a tag and in the views over several mailboxes. */
function openShared(state: Shown): Mailbox | undefined {
  if (state.selectedKeyword || state.viewingAccountId) return undefined;
  const folder = state.mailboxes.find((one) => one.id === state.selectedMailbox)
    ?? (state.scheduledAccountScope ? state.mailboxes.find((one) => one.accountId === state.scheduledAccountScope) : undefined);
  return folder?.isShared && folder.accountName?.includes("@") ? folder : undefined;
}
export const openSharedAddress = (state: Shown): string | null => openShared(state)?.accountName?.toLowerCase() ?? null;
/** The mail server's id of the organization's mailbox that is open. */
export function openNamedAccount(state: Shown): string | undefined {
  const folder = openShared(state);
  return folder && namedMailboxAt(folder.accountName) ? folder.accountId : undefined;
}
