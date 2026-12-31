"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// An organization's mailbox is shared with the people who open it: its folders are in the list beside their own.
// Here is which one is open, how to open another, and what happens when it is taken away.
import { useEffect, useRef } from "react";
import { useMailCommand } from "@/hooks/use-all-accounts";
import { withBasePath } from "@/lib/browser-navigation";
import type { Mailbox } from "@/lib/jmap/types";
import { useAuthStore } from "@/stores/auth-store";
import { useEmailStore } from "@/stores/email-store";
import { openNamedAccount, openSharedAddress, useKnown } from "./known-suite";
import { mailboxOrganization, type Suite } from "./suite";

export { openSharedAddress };

const isOf = (folder: Mailbox, address: string) => !!folder.isShared && folder.accountName?.toLowerCase() === address;

export const useOpenSharedAddress = () => useEmailStore(openSharedAddress);
/** The mail server's id of the organization's mailbox that is open. */
export function useOpenNamedAccount(): string | undefined {
  useKnown((state) => state.known); // Asked again when Accounts has answered.
  return useEmailStore(openNamedAccount);
}

const inboxOf = (folders: Mailbox[], address: string) => folders.find((one) => one.role === "inbox" && isOf(one, address));

let wanted: string | null = null;
/** The inbox to open, for the mail page's own way of opening a folder (components/mail/use-mail-shortcuts.ts). */
export function takeWantedInbox(folders: Mailbox[]): string | null {
  const address = wanted;
  wanted = null;
  return address ? inboxOf(folders, address)?.id ?? null : null;
}
export const pageLoad = { go: (address: string) => location.assign(address) };
/**
 * Opens the inbox of a shared mailbox, from any page. One the person was let into after this page was loaded has no folders
 * here yet, and no sender either: then the page is loaded again, on that organization. A text not saved is asked about as always.
 */
export function useOpenMailbox(): (address: string, organization?: string) => void {
  const command = useMailCommand();
  return (address, organization) => {
    const { mailboxes } = useEmailStore.getState();
    if (organization && mailboxes.length && !inboxOf(mailboxes, address)) return pageLoad.go(withBasePath(`/?organization=${organization}`));
    wanted = address; command("owni-mailbox");
  };
}

const SETTLED = 1500, TRIES = 10;
/**
 * Opens a mailbox that the page's address asked for, once its folders are there. While the page starts it may choose its
 * own first folder after that, so the mailbox is opened again until it stays, or until the person does something in it.
 */
export function useAskedMailbox(address: string | null, opened: () => void) {
  const there = useEmailStore((state) => !!address && !!inboxOf(state.mailboxes, address)), isOpen = useOpenSharedAddress() === address, open = useOpenMailbox();
  const run = useRef({ open, opened }), done = useRef<string | null>(null), tries = useRef(0);
  useEffect(() => { run.current = { open, opened }; });
  useEffect(() => {
    if (!address || !there || done.current === address) return;
    const end = () => { done.current = address; run.current.opened(); };
    const again = () => { if (tries.current++ < TRIES) run.current.open(address); else end(); };
    if (!isOpen) {
      again();
      const timer = setInterval(() => { if (done.current !== address) again(); }, SETTLED);
      return () => clearInterval(timer);
    }
    const timer = setTimeout(end, SETTLED);
    window.addEventListener("pointerdown", end, true);
    window.addEventListener("keydown", end, true);
    return () => { clearTimeout(timer); window.removeEventListener("pointerdown", end, true); window.removeEventListener("keydown", end, true); };
  }, [there, isOpen, address]);
}

/** When an organization's mailbox is taken away while it is open: back to the person's own inbox, so its mail does not stay on the page. */
export function useMailboxTakenAway(suite: Suite | null) {
  const command = useMailCommand(), named = useRef(new Set<string>()), run = useRef(command);
  useEffect(() => { run.current = command; });
  useEffect(() => {
    if (!suite) return;
    const open = openSharedAddress(useEmailStore.getState());
    for (const box of suite.mailboxes) if (mailboxOrganization(suite, box.address)) named.current.add(box.address);
    // Accounts no longer lists it. The mail server decides: its folders are asked for again.
    if (open && named.current.has(open) && !suite.mailboxes.some((box) => box.address === open)) refresh();
  }, [suite]);
  useEffect(() => useEmailStore.subscribe((now, before) => {
    const open = openSharedAddress(before);
    if (!open || !named.current.has(open)) return;
    if (now.mailboxes !== before.mailboxes && now.mailboxes.length && !now.mailboxes.some((one) => isOf(one, open))) queueMicrotask(() => run.current("account-inbox"));
    else if (now.listError && now.listError !== before.listError) queueMicrotask(refresh);
  }), []);
}
function refresh() {
  const { client } = useAuthStore.getState();
  if (client) void useEmailStore.getState().fetchMailboxes(client);
}
