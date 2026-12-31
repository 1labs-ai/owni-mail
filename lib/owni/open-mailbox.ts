"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// An organization's mailbox is shared with the people who open it: its folders are in the list beside their own.
// Here is which one is open, how to open another, and what happens when it is taken away.
import { useEffect, useRef } from "react";
import { useMailCommand } from "@/hooks/use-all-accounts";
import type { Mailbox } from "@/lib/jmap/types";
import { useAuthStore } from "@/stores/auth-store";
import { useEmailStore } from "@/stores/email-store";
import { mailboxOrganization, type Suite } from "./suite";

type Shown = Pick<ReturnType<typeof useEmailStore.getState>, "mailboxes" | "selectedMailbox" | "selectedKeyword" | "scheduledAccountScope" | "viewingAccountId">;
const isOf = (folder: Mailbox, address: string) => !!folder.isShared && folder.accountName?.toLowerCase() === address;

/** The address of the shared mailbox whose folder is open; null in the person's own, in a tag and in the views over several mailboxes. */
export function openSharedAddress(state: Shown): string | null {
  if (state.selectedKeyword || state.viewingAccountId) return null;
  const folder = state.mailboxes.find((one) => one.id === state.selectedMailbox)
    ?? (state.scheduledAccountScope ? state.mailboxes.find((one) => one.accountId === state.scheduledAccountScope) : undefined);
  return folder?.isShared && folder.accountName?.includes("@") ? folder.accountName.toLowerCase() : null;
}
export const useOpenSharedAddress = () => useEmailStore(openSharedAddress);

const inboxOf = (folders: Mailbox[], address: string) => folders.find((one) => one.role === "inbox" && isOf(one, address));

let wanted: string | null = null;
/** The inbox to open, for the mail page's own way of opening a folder (components/mail/use-mail-shortcuts.ts). */
export function takeWantedInbox(folders: Mailbox[]): string | null {
  const address = wanted;
  wanted = null;
  return address ? inboxOf(folders, address)?.id ?? null : null;
}
/** Opens the inbox of a shared mailbox, from any page. */
export function useOpenMailbox(): (address: string) => void {
  const command = useMailCommand();
  return (address) => { wanted = address; command("owni-mailbox"); };
}

/** Opens a mailbox that the page's address asked for, once its folders are there. */
export function useAskedMailbox(address: string | null, opened: () => void) {
  const there = useEmailStore((state) => !!address && !!inboxOf(state.mailboxes, address)), open = useOpenMailbox();
  const run = useRef(() => {});
  useEffect(() => { run.current = () => { opened(); open(address!); }; });
  useEffect(() => { if (there) run.current(); }, [there, address]);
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
