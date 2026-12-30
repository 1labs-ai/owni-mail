"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
import { useEffect } from "react";
import { create } from "zustand";
import { getActiveAccountSlot, getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { apiFetch, withBasePath } from "@/lib/browser-navigation";
import { useConfig } from "@/hooks/use-config";
import { useAccountStore } from "@/stores/account-store";
import { appsOrganization, logoAddress, mailboxOrganization, ORGANIZATION_ID, type Suite, type SuiteOrganization } from "./suite";

const ASKED = "owni_organization";

/** Keeps `?organization=` for this tab: signing in goes through other pages and loses it. */
export function rememberOrganization() {
  const asked = new URLSearchParams(location.search).get("organization");
  try {
    if (asked && ORGANIZATION_ID.test(asked)) sessionStorage.setItem(ASKED, asked.toLowerCase());
  } catch { /* Without storage only the address itself counts. */ }
}
const askedOrganization = () => {
  rememberOrganization();
  try { return sessionStorage.getItem(ASKED); } catch { return null; }
};

export interface SuiteView { address: string; suite: Suite; organization: SuiteOrganization | null; appsOf: SuiteOrganization | null; logo: (organization: SuiteOrganization) => string | null }

type Known = { account: string | null; view: SuiteView } | null;
const useKnown = create<{ known: Known }>(() => ({ known: null }));
const setKnown = (known: Known) => useKnown.setState({ known });
/** What the sidebar asked for, for the rest of the page. Asks nothing itself. */
export function useKnownSuite(): SuiteView | null {
  const account = useAccountStore((state) => state.activeAccountId);
  return useKnown(({ known }) => known && known.account === account ? known.view : null);
}

/** The person's organizations and apps, or null while Accounts has not said. Asked again for another sign-in, and on coming back after a minute. */
export function useSuite(): SuiteView | null {
  const { owniAccounts } = useConfig();
  const account = useAccountStore((state) => state.activeAccountId);
  const address = useAccountStore((state) => { const open = state.accounts.find((one) => one.id === state.activeAccountId); return open?.email || open?.username || ""; });
  useEffect(() => {
    if (!owniAccounts) return;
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
        const suite = (await response.json()) as Suite;
        if (over) return;
        const organization = mailboxOrganization(suite, address);
        setKnown({ account, view: {
          address, suite, organization, appsOf: appsOrganization(suite, organization, askedOrganization()),
          logo: (organization) => { const picture = logoAddress(organization); return picture && withBasePath(picture + (slot === null ? "" : "&slot=" + slot)); },
        } });
      } catch { /* Mail works without it. */ }
    };
    void load();
    window.addEventListener("focus", load);
    return () => { over = true; window.removeEventListener("focus", load); };
  }, [account, address, owniAccounts]);
  return useKnownSuite();
}
