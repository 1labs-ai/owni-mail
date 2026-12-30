"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// The organization in the box under the name, and the others to change to.
import { useEffect, useState } from "react";
import { initials, organizationLink, type SuiteOrganization } from "@/lib/owni/suite";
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

/** "Change organization" in the account menu: ordinary links, so an unsent mail asks before the page is left. */
export function OrganizationRows({ view }: { view: SuiteView }) {
  // Another organization is offered only once its mail is a mailbox of its own.
  const others = !view.organization ? [] : view.suite.organizations.flatMap((organization) => {
    const link = organization.id === view.organization!.id ? null : organizationLink(organization);
    return link ? [{ organization, ...link }] : [];
  });
  if (!others.length) return null;
  return (
    <div className="owni-organizations" role="group" aria-label="Change organization">
      <p aria-hidden="true">Change organization</p>
      {others.map(({ organization, url, opens }) => (
        <a key={organization.id} href={url} role="menuitem" title={organization.name}>
          <OrganizationMark organization={organization} view={view} />
          <span><b>{organization.name}</b>{opens && <small>Opens {opens}</small>}</span>
        </a>
      ))}
    </div>
  );
}

export function RememberOrganization() {
  useEffect(rememberOrganization, []);
  return null;
}
