"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// Which organization's address a mail came to, for a mailbox that holds addresses of several.
import { receivingOrganizations } from "@/lib/owni/suite";
import { useKnownSuite } from "@/lib/owni/use-suite";
import { OrganizationMark } from "./organization";

type People = { email: string }[] | null;
export function useReceivedBy(email: { to?: People; cc?: People; bcc?: People }) {
  const view = useKnownSuite();
  if (!view) return null;
  const receivers = [email.to, email.cc, email.bcc].flatMap((people) => (people ?? []).map((person) => person.email ?? ""));
  return receivingOrganizations(view.suite, view.address, receivers).map((organization) => (
    <span key={organization.id} className="owni-received" title={`Sent to an address of ${organization.name}`}>
      <OrganizationMark organization={organization} view={view} small />{organization.name}
    </span>
  ));
}
