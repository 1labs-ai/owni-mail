// Owni's change to Bulwark Webmail, 31 December 2026.
// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const signIn = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stalwart/credentials", () => ({ getStalwartCredentials: signIn }));
import { GET as getLogo } from "@/app/api/owni/logo/route";
import { GET as getSuite } from "@/app/api/owni/suite/route";
import { GET as getIcon } from "@/app/api/owni/icon/route";
import { appsOrganization, initials, logoAddress, mailboxOrganization, organizationLink, readSuite, receivingOrganizations } from "../suite";

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333";
const app = (key: string, id: string) => ({ key, name: "Owni " + key, line: "", url: `https://${key}.example/?organization=${id}` });
const answer = { accounts_url: "https://accounts.example/", organizations: [
  { id: A, name: "Alder Studio", role: "owner", logo: true, logo_updated_at: "2026-12-30T10:00:00+00:00", products: [app("mail", A), app("connect", A)] },
  { id: B, name: "Birch Foods", logo: false, products: [app("connect", B)] },
  { id: C, name: "Cedar Club", products: [] },
  { id: "no id", name: "Left out" }, null] };
const token = { trusted: true, authHeader: "Bearer secret-token" };
const ask = (path: string) => new NextRequest("https://mail.example" + path);
const accounts = vi.fn();

beforeEach(() => { vi.stubEnv("OWNI_ACCOUNTS_URL", "https://accounts.example"); vi.stubGlobal("fetch", accounts); accounts.mockReset(); signIn.mockReset().mockResolvedValue(token); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("shows only complete organizations, and never guesses which one is open", () => {
  const suite = readSuite(answer);
  expect(suite.organizations.map(o => o.name)).toEqual(["Alder Studio", "Birch Foods", "Cedar Club"]);
  const boxes = { mailboxes: [{ organization: A, kind: "person", address: "Mia@alder.example", addresses: [{ address: "Mia@alder.example", organization: A }, { address: "hello@birch.example", organization: B }] }, { organization: B, kind: "organization", address: "team@birch.example", addresses: [{ address: "team@birch.example", organization: B }] }, { organization: "x", address: "y" }] };
  expect(mailboxOrganization(suite, "mia@alder.example")).toBeNull();
  const early = readSuite(answer, boxes), known = readSuite(answer, boxes, true);
  // Before the mailboxes are split the box names nobody, but a mail still says whose address it came to.
  expect(mailboxOrganization(early, "mia@alder.example")).toBeNull();
  const came = (...to: string[]) => receivingOrganizations(early, "mia@alder.example", to).map((one) => one.name);
  expect(came("HELLO@birch.example", "x@else.example")).toEqual(["Birch Foods"]);
  expect(came("mia@alder.example", "hello@birch.example")).toEqual(["Alder Studio", "Birch Foods"]);
  expect(came("x@else.example")).toEqual([]);
  expect(receivingOrganizations(early, "team@birch.example", ["team@birch.example"])).toEqual([]);
  expect(known.mailboxes.length).toBe(2);
  expect(mailboxOrganization(known, "MIA@alder.example")?.name).toBe("Alder Studio");
  expect(mailboxOrganization(known, "hello@birch.example")?.name).toBe("Alder Studio");
  expect(mailboxOrganization(known, "else@alder.example")).toBeNull();
  expect(appsOrganization(suite, null, null)).toBeNull();
  expect(appsOrganization(suite, null, B)?.name).toBe("Birch Foods");
  expect(appsOrganization(suite, null, "44444444-4444-4444-8444-444444444444")).toBeNull();
  expect(readSuite("nonsense")).toEqual({ organizations: [], mailboxes: [], split: false, accountsUrl: null });
});
it("leads to Mail, else to the first app there, else nowhere", () => {
  const [a, b, c] = readSuite(answer).organizations;
  expect(organizationLink(a)).toEqual({ url: app("mail", A).url, opens: null });
  expect(organizationLink(b)).toEqual({ url: app("connect", B).url, opens: "Owni connect" });
  expect(organizationLink(c)).toBeNull();
});
it("takes only web addresses", () => {
  const bad = readSuite({ accounts_url: "javascript:alert(1)", organizations: [{ id: A, name: "A", products: [{ key: "mail", name: "Mail", url: "javascript:alert(1)" }] }] });
  expect(bad.accountsUrl).toBeNull(); expect(bad.organizations[0].apps).toEqual([]);
});
it("gives a changed logo a new address, and letters without one", () => {
  const [a, b] = readSuite(answer).organizations;
  expect(logoAddress(a)).toContain(A); expect(logoAddress({ ...a, logo: "later" })).not.toBe(logoAddress(a)); expect(logoAddress(b)).toBeNull();
  expect([initials("Birch Foods"), initials("Cedar"), initials("")]).toEqual(["BF", "CE", ""]);
});

it("asks Accounts as the person and keeps the token on the server", async () => {
  accounts.mockImplementation(async (url: URL) => url.pathname === "/api/suite/" ? Response.json(answer) : new Response(null, { status: 404 }));
  const response = await getSuite(ask("/api/owni/suite")), text = await response.text();
  expect(String(accounts.mock.calls[0][0])).toBe("https://accounts.example/api/suite/?product=mail");
  expect(accounts.mock.calls[0][1].headers.Authorization).toBe("Bearer secret-token");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(text).toContain("Alder Studio"); expect(text).not.toContain("secret-token");
});
it("says that the mailboxes are split only when the operator does", async () => {
  accounts.mockImplementation(async (url: URL) => Response.json(url.pathname === "/api/suite/" ? answer : { mailboxes: [{ organization: A, address: "mia@alder.example" }] }));
  const ask2 = async () => (await getSuite(ask("/api/owni/suite"))).json();
  expect(await ask2()).toMatchObject({ split: false, mailboxes: [{ organization: A }] });
  vi.stubEnv("OWNI_MAILBOXES_SPLIT", "true"); expect((await ask2()).split).toBe(true);
});
it("does not ask without the setting, a sign-in, our own mail server or a token", async () => {
  for (const [person, status] of [[null, 401], [{ ...token, trusted: false }, 401], [{ ...token, authHeader: "Basic eA==" }, 401]] as const) {
    signIn.mockResolvedValue(person); expect((await getSuite(ask("/api/owni/suite"))).status).toBe(status);
  }
  vi.stubEnv("OWNI_ACCOUNTS_URL", ""); expect((await getSuite(ask("/api/owni/suite"))).status).toBe(404);
  expect(accounts).not.toHaveBeenCalled();
});
it("passes a refusal on without its text, and calls anything else unknown", async () => {
  for (const [given, passed] of [[401, 401], [403, 403], [500, 503], [302, 503]]) {
    accounts.mockResolvedValue(new Response(given === 302 ? null : "why", { status: given }));
    const response = await getSuite(ask("/api/owni/suite")); expect(response.status).toBe(passed); expect(await response.text()).toBe("");
  }
  accounts.mockRejectedValue(new Error("down")); expect((await getSuite(ask("/api/owni/suite"))).status).toBe(503);
  accounts.mockResolvedValue(new Response("<html>")); expect((await getSuite(ask("/api/owni/suite"))).status).toBe(503);
});
it("hands on a logo only when it is a picture", async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
  accounts.mockResolvedValue(new Response(png)); const good = await getLogo(ask("/api/owni/logo?organization=" + A));
  expect(good.headers.get("content-type")).toBe("image/png"); expect(good.headers.get("cache-control")).toContain("private");
  accounts.mockResolvedValue(new Response("<svg onload=alert(1)>")); expect((await getLogo(ask("/api/owni/logo?organization=" + A))).status).toBe(503);
  accounts.mockClear(); expect((await getLogo(ask("/api/owni/logo?organization=../../x"))).status).toBe(404); expect(accounts).not.toHaveBeenCalled();
});
it("hands on an icon that cannot run anything, and asks only for product names", async () => {
  accounts.mockResolvedValue(new Response("<svg></svg>")); const good = await getIcon(ask("/api/owni/icon?product=books-live&dark=1"));
  expect(String(accounts.mock.calls[0][0])).toBe("https://accounts.example/static/suite/icons/books-live-dark.svg"); expect(good.headers.get("content-security-policy")).toContain("sandbox");
  accounts.mockResolvedValue(new Response("<html>")); expect((await getIcon(ask("/api/owni/icon?product=crm"))).status).toBe(503);
  accounts.mockClear(); expect((await getIcon(ask("/api/owni/icon?product=../x"))).status).toBe(404); expect(accounts).not.toHaveBeenCalled();
});
