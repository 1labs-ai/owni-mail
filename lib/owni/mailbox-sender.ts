"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// Who a mail is from when it is written inside an organization's mailbox: always that mailbox, never quietly the person.
import { useEffect, useMemo, useState } from "react";
import type { Identity } from "@/lib/jmap/types";
import { findDraftIdentityId, findReplyIdentityId } from "@/lib/reply-identity";
import { isSelfSent } from "@/lib/reply-recipients";
import { useAccountStore } from "@/stores/account-store";
import { namedMailboxAt, restoreKnown, useKnown } from "./known-suite";
import type { NamedMailbox } from "./suite";

type People = { email?: string; name?: string | null }[] | undefined;
type Original = { from?: People; to?: People; cc?: People; bcc?: People; deliveredTo?: string[] };

/** The mailbox's own address; for an answer the one of its addresses the mail came to. Null when no sender is known for it. */
export function senderOf(box: NamedMailbox, identities: Identity[], original?: Original | null): Identity | null {
  const own = identities.filter((one) => box.addresses.includes(one.email?.toLowerCase()));
  let id: string | null | undefined = null;
  if (original && own.length) {
    const { from, to, cc, bcc, deliveredTo } = original as Parameters<typeof findReplyIdentityId>[1] & { from?: { email?: string; name?: string }[] };
    if (isSelfSent({ from }, box.addresses)) id = findDraftIdentityId(own, from?.[0]);
    id ??= findReplyIdentityId(own, { to, cc, bcc, deliveredTo });
  }
  return own.find((one) => one.id === id) ?? own.find((one) => one.email.toLowerCase() === box.address) ?? null;
}
/** The same for the short answer under a mail: only this one sender, so nothing of the person's is taken instead. */
export const sendersIn = (address: string | null | undefined, identities: Identity[], original: Original): Identity[] => {
  const box = namedMailboxAt(address);
  if (!box) return identities;
  const sender = senderOf(box, identities, original);
  return sender ? [sender] : [];
};
/** For a saved draft: without a sender it still names the mailbox, and lies in its Drafts. */
export function draftSendersIn(address: string | null | undefined, identities: Identity[], original: Original): Identity[] {
  const senders = sendersIn(address, identities, original);
  return senders.length || !namedMailboxAt(address) ? senders : [{ id: "", name: "", email: address!, mayDelete: false } as Identity];
}
/** The addresses that count as "sent by us" in the mailbox holding a mail. */
export const ownAddressesIn = (address: string | null | undefined): string[] | undefined => address ? namedMailboxAt(address)?.addresses ?? [address] : undefined;

export const noSenderText = (address: string) => `Mail knows no sender for ${address}. Choose another address in From before you send.`;

/**
 * The organization's mailbox a new mail, answer or forward was started in. It stays with the text when another folder is opened.
 * `kept` is what an earlier composer of the same text noted: null for one started in the person's own mailbox.
 */
export function useStartedIn(address: string | null | undefined, kept: string | null | undefined): { from: string | null; box: NamedMailbox | null } {
  const [from] = useState(() => (kept !== undefined ? kept : address?.toLowerCase() ?? null));
  const known = useKnown((state) => state.known), account = useAccountStore((state) => state.activeAccountId);
  useEffect(() => restoreKnown(account), [account]);
  const now = useMemo(() => namedMailboxAt(from, known), [from, known, account]); // eslint-disable-line react-hooks/exhaustive-deps -- the account is read inside
  const [first, setFirst] = useState(now);
  if (!first && now) setFirst(now);
  return { from, box: first ?? now };
}
