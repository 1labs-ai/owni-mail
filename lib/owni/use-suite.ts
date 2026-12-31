"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
import { useEffect, useMemo } from "react";
import { getActiveAccountSlot, getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { apiFetch, withBasePath } from "@/lib/browser-navigation";
import { useConfig } from "@/hooks/use-config";
import { useAccountStore } from "@/stores/account-store";
import { restoreKnown, setKnown, useKnown } from "./known-suite";
import { useOpenSharedAddress } from "./open-mailbox";
import { appsOrganization, logoAddress, mailboxOrganization, ORGANIZATION_ID, organizationMailboxes, type Suite, type SuiteOrganization } from "./suite";

const ASKED = "owni_organization", OPEN = "owni_open";

/** Keeps `?organization=` for this tab: signing in goes through other pages and loses it. */
export function rememberOrganization(open = false) {
  const asked = new URLSearchParams(location.search).get("organization");
  try {
    if (!asked || !ORGANIZATION_ID.test(asked)) return;
    sessionStorage.setItem(ASKED, asked.toLowerCase());
    if (open) sessionStorage.setItem(OPEN, asked.toLowerCase());
  } catch { /* Without storage only the address itself counts. */ }
}
/** The mailbox the page's address asked for, until it was opened: a later look at another mailbox is not turned back. */
export function askedMailbox(suite: Suite | undefined): string | null {
  try {
    const asked = suite && sessionStorage.getItem(OPEN);
    return (asked && organizationMailboxes(suite).find((one) => one.organization.id.toLowerCase() === asked)?.address) || null;
  } catch { return null; }
}
export const askedMailboxOpened = () => { try { sessionStorage.removeItem(OPEN); } catch { /* Nothing was kept. */ } };
const askedOrganization = () => {
  rememberOrganization();
  try { return sessionStorage.getItem(ASKED); } catch { return null; }
};

/** `address` is the person's own; `mailbox` and `organization` are those of the open organization's mailbox, else null. */
export interface SuiteView { address: string; mailbox: string | null; suite: Suite; organization: SuiteOrganization | null; appsOf: SuiteOrganization | null; logo: (organization: SuiteOrganization) => string | null }

/** What the sidebar asked for, for the rest of the page, seen from the open mailbox. Asks nothing itself. */
export function useKnownSuite(): SuiteView | null {
  const account = useAccountStore((state) => state.activeAccountId), open = useOpenSharedAddress();
  const known = useKnown(({ known }) => (known && known.account === account ? known : null));
  return useMemo(() => {
    if (!known) return null;
    const { address, suite, asked, slot } = known, organization = open ? mailboxOrganization(suite, open) : null;
    const logo = (one: SuiteOrganization) => { const picture = logoAddress(one); return picture && withBasePath(picture + (slot === null ? "" : "&slot=" + slot)); };
    return { address, suite, logo, organization, mailbox: organization && open, appsOf: appsOrganization(suite, organization, asked) };
  }, [known, open]);
}

/** The person's organizations and apps, or null while Accounts has not said. Asked again for another sign-in, and on coming back after a minute. */
export function useSuite(): SuiteView | null {
  const { owniAccounts } = useConfig();
  const account = useAccountStore((state) => state.activeAccountId);
  const address = useAccountStore((state) => { const open = state.accounts.find((one) => one.id === state.activeAccountId); return open?.email || open?.username || ""; });
  useEffect(() => {
    if (!owniAccounts) return;
    restoreKnown(account);
    let over = false, asked = 0;
    const load = async () => {
      if (Date.now() - asked < 60_000) return;
      asked = Date.now();
      try {
        const slot = getActiveAccountSlot(), response = await apiFetch("/api/owni/suite", { headers: getActiveAccountSlotHeaders() });
        if (over) return;
        // Refused: nothing of an earlier answer stays. Not reachable: it does.
        if ([401, 403, 404].includes(response.status)) return setKnown(null);
        if (!response.ok) return;
        let suite = (await response.json()) as Suite;
        if (over) return;
        // The organizations came without the mailboxes: the earlier list stays, or a mail would start from the person's address.
        const earlier = useKnown.getState().known;
        if (!suite.mailboxesKnown && earlier?.account === account && earlier.suite.mailboxesKnown) suite = { ...suite, mailboxes: earlier.suite.mailboxes, mailboxesKnown: true };
        setKnown({ account, address, suite, asked: askedOrganization(), slot });
        // It has no named mailbox now: one that gets its name later does not open in the middle of the person's work.
        if (suite.mailboxesKnown && !askedMailbox(suite)) askedMailboxOpened();
      } catch { /* Mail works without it. */ }
    };
    void load();
    window.addEventListener("focus", load);
    return () => { over = true; window.removeEventListener("focus", load); };
  }, [account, address, owniAccounts]);
  return useKnownSuite();
}
