// Owni's change to Bulwark Webmail, 31 December 2026.
// The organizations and apps of the person signed in, as Owni Accounts lists them.
// For display only: the list never opens a mailbox or gives any access.
export interface SuiteApp { key: string; name: string; line: string; url: string }
export interface SuiteOrganization { id: string; name: string; logo: string | null; apps: SuiteApp[] }
/** `named`: all mail in this mailbox is the organization's, so its name may stand over it. Only Accounts says so. */
export interface OwniMailbox { organization: string; shared: boolean; named: boolean; address: string; addresses: { address: string; organization: string }[] }
export interface Suite { organizations: SuiteOrganization[]; mailboxes: OwniMailbox[]; /** False when Accounts did not answer about them: then none in the list says nothing. */ mailboxesKnown: boolean; accountsUrl: string | null }

export const ORGANIZATION_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const text = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 200) : "");
const rows = (value: unknown) => (Array.isArray(value) ? value : []).filter((row): row is Record<string, unknown> => !!row && typeof row === "object");

function webAddress(value: unknown): string | null {
  try {
    const url = new URL(text(value));
    return url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost") ? url.href : null;
  } catch {
    return null;
  }
}

/** Accounts' two answers, the organizations and the mailboxes, reduced to what is shown. Anything incomplete is left out. */
export function readSuite(answer: unknown, boxes?: unknown): Suite {
  const data = (answer && typeof answer === "object" ? answer : {}) as Record<string, unknown>;
  return {
    accountsUrl: webAddress(data.accounts_url),
    mailboxesKnown: Array.isArray((boxes as Record<string, unknown> | null | undefined)?.mailboxes),
    mailboxes: rows((boxes as Record<string, unknown> | null | undefined)?.mailboxes).flatMap((row) => {
      const organization = text(row.organization).toLowerCase(), address = text(row.address).toLowerCase();
      if (!ORGANIZATION_ID.test(organization) || !address) return [];
      return [{ organization, shared: row.kind === "organization", named: row.named === true, address, addresses: rows(row.addresses).map((one) => ({ address: text(one.address).toLowerCase(), organization: text(one.organization).toLowerCase() })).filter((one) => one.address && ORGANIZATION_ID.test(one.organization)) }];
    }),
    organizations: rows(data.organizations).flatMap((row) => {
      const id = text(row.id), name = text(row.name);
      if (!ORGANIZATION_ID.test(id) || !name) return [];
      const apps = rows(row.products).flatMap((app) => {
        const url = webAddress(app.url), key = text(app.key);
        return url && key ? [{ key, name: text(app.name) || key, line: text(app.line), url }] : [];
      });
      // The time of the last change makes a new logo a new address.
      return [{ id, name, logo: row.logo === true ? text(row.logo_updated_at) || "1" : null, apps }];
    }),
  };
}

export const logoAddress = (organization: SuiteOrganization) =>
  organization.logo ? `/api/owni/logo?organization=${organization.id}&v=${encodeURIComponent(organization.logo)}` : null;

const byId = (suite: Suite, id: string | undefined) => suite.organizations.find((organization) => organization.id.toLowerCase() === id) ?? null;
const boxOf = (suite: Suite, own: string) => suite.mailboxes.find((one) => one.address === own) ?? suite.mailboxes.find((one) => one.addresses.some((other) => other.address === own));

/** Accounts says it, and no address in it speaks against it. */
const holdsOne = (box: OwniMailbox) => box.shared && box.named && box.addresses.every((one) => one.organization === box.organization);
export interface NamedMailbox { address: string; addresses: string[] }
/** An organization's own mailbox with all its addresses, its own first. */
export function namedMailbox(suite: Suite, address: string): NamedMailbox | null {
  const box = suite.mailboxes.find((one) => one.address === address.toLowerCase());
  return box && holdsOne(box) && byId(suite, box.organization) ? { address: box.address, addresses: [...new Set([box.address, ...box.addresses.map((one) => one.address)])] } : null;
}
/** The organization whose name stands over the open mailbox. Null keeps the person's own name: the mail there could be another organization's. */
export function mailboxOrganization(suite: Suite, address: string): SuiteOrganization | null {
  const box = suite.mailboxes.find((one) => one.address === address.toLowerCase());
  return box && holdsOne(box) ? byId(suite, box.organization) : null;
}
/** The organizations with a mailbox of their own, each with its first one, in Accounts' order. */
export const organizationMailboxes = (suite: Suite): { organization: SuiteOrganization; address: string }[] =>
  suite.mailboxes.flatMap((box, at) => {
    const organization = holdsOne(box) && suite.mailboxes.findIndex((one) => holdsOne(one) && one.organization === box.organization) === at ? byId(suite, box.organization) : null;
    return organization ? [{ organization, address: box.address }] : [];
  });
/** Whose addresses a mail came to, in a mailbox that holds addresses of several organizations. In any other mailbox there is nothing to tell apart. */
export function receivingOrganizations(suite: Suite, address: string, receivers: string[]): SuiteOrganization[] {
  const own = boxOf(suite, address.toLowerCase())?.addresses ?? [];
  if (new Set(own.map((one) => one.organization)).size < 2) return [];
  const met = new Set(receivers.flatMap((receiver) => own.filter((one) => one.address === receiver.toLowerCase()).map((one) => one.organization)));
  return suite.organizations.filter((organization) => met.has(organization.id.toLowerCase()));
}
const hasMail = (organization: SuiteOrganization) => organization.apps.some((app) => app.key === "mail");
/** Whose apps the menu lists: the open mailbox's organization, else the one asked for, else the first with Mail. One without Mail only when there is no other. */
export function appsOrganization(suite: Suite, mailbox: SuiteOrganization | null, asked: string | null): SuiteOrganization | null {
  const wanted = suite.organizations.find((organization) => organization.id.toLowerCase() === asked?.toLowerCase());
  return mailbox ?? (wanted && hasMail(wanted) ? wanted : suite.organizations.find(hasMail) ?? wanted ?? (suite.organizations.length === 1 ? suite.organizations[0] : null));
}

/** Two letters while there is no logo. */
export const initials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? words[0]?.[1] ?? "")).toUpperCase();
};
