"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// The organization in the box under the name, and the others to change to.
import { useEffect, useState, type ReactNode } from "react";
import { toUnicodeEmail } from "@/lib/idn";
import { useOpenMailbox } from "@/lib/owni/open-mailbox";
import { initials, organizationMailboxes, type SuiteOrganization } from "@/lib/owni/suite";
import { rememberOrganization, type SuiteView } from "@/lib/owni/use-suite";
import "./organization.css";

/** The logo, or two letters while there is none or it does not load. */
export function OrganizationMark({ organization, view, small }: { organization: SuiteOrganization; view: SuiteView; small?: boolean }) {
  const address = view.logo(organization), [failed, setFailed] = useState<string | null>(null);
  return (
    <span className="owni-mark" data-small={small || undefined} data-logo={(address && failed !== address) || undefined} aria-hidden="true">
      {address && failed !== address ? <img src={address} alt="" onError={() => setFailed(address)} /> : initials(organization.name)}
    </span>
  );
}

/** "Change organization" in the account menu: the organizations with a mailbox of their own. The person's own mailbox is the account's row above. */
export function OrganizationRows({ view, close, unread }: { view: SuiteView; close: () => void; unread?: (address: string) => ReactNode }) {
  const open = useOpenMailbox(), others = organizationMailboxes(view.suite).filter(({ organization }) => organization.id !== view.organization?.id);
  if (!others.length) return null;
  return (
    <div className="owni-organizations" role="group" aria-label="Change organization">
      <p aria-hidden="true">Change organization</p>
      {others.map(({ organization, address }) => (
        <button key={organization.id} type="button" role="menuitem" title={organization.name} onClick={() => { close(); open(address, organization.id); }}>
          <OrganizationMark organization={organization} view={view} />
          <span><span className="owni-named"><b>{organization.name}</b>{unread?.(address)}</span><small>{toUnicodeEmail(address)}</small></span>
        </button>
      ))}
    </div>
  );
}

/** On a phone, above the list: which organization's mailbox is open, and its folder. Nothing in the person's own mailbox. */
export function OpenMailboxLine({ view, folder }: { view: SuiteView | null; folder: string }) {
  if (!view?.organization || !view.mailbox) return null;
  return (
    <div className="owni-open-mailbox" title={view.organization.name}>
      <b dir="auto">{folder}</b><span dir="auto">{toUnicodeEmail(view.mailbox)}</span>
    </div>
  );
}

export function RememberOrganization() {
  useEffect(() => rememberOrganization(true), []);
  return null;
}
