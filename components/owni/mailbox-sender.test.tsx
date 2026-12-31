// Owni's change to Bulwark Webmail, 31 December 2026.
// Written inside an organization's mailbox: from that mailbox, never quietly from the person.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }), usePathname: () => "/" }));
vi.mock("@/hooks/use-config", async (original) => { const real = await original<{ useConfig: () => object }>(); return { ...real, useConfig: () => ({ ...real.useConfig(), owniAccounts: true }) }; });
vi.mock("@/components/email/rich-text-editor", () => ({ RichTextEditor: ({ content }: { content?: string }) => <div data-testid="body">{content}</div> }));
vi.mock("@/components/plugins/plugin-slot", () => ({ PluginSlot: () => null }));
vi.mock("@/components/tour/tour-provider", () => ({ useTour: () => ({ startTour: vi.fn(), resetTourCompletion: vi.fn(), activeTour: null, endTour: vi.fn(), registerStep: vi.fn() }) }));
vi.mock("@/contexts/drag-drop-context", () => ({ useDragDropContext: () => ({ isDragging: false }) }));
vi.mock("@/hooks/use-mailbox-drop", () => ({ useMailboxDrop: () => ({ dropHandlers: {}, isValidDropTarget: false, isInvalidDropTarget: false }) }));
const toasts = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("@/stores/toast-store", async (original) => { const real = await original<{ toast: object }>(); return { ...real, toast: { ...real.toast, error: toasts.error } }; });

const { EmailComposer } = await import("@/components/email/email-composer");
const { Sidebar } = await import("@/components/layout/sidebar");
const { useAccountStore } = await import("@/stores/account-store");
const { useAuthStore } = await import("@/stores/auth-store");
const { useEmailStore } = await import("@/stores/email-store");
const { useIdentityStore } = await import("@/stores/identity-store");
const { tagViewAccounts } = await import("@/stores/email/account-clients");
const { setKnown, restoreKnown, useKnown } = await import("@/lib/owni/known-suite");
const { draftSendersIn, ownAddressesIn, senderOf, sendersIn } = await import("@/lib/owni/mailbox-sender");
const { appsOrganization, readSuite } = await import("@/lib/owni/suite");
const { quickReplyEnvelope } = await import("@/lib/outgoing/quick-reply-envelope");

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", HELLO = "hello@birch.example";
const suite = (named = true) => readSuite({ organizations: [{ id: A, name: "Alder Studio", products: [] }, { id: B, name: "Birch Foods", products: [{ key: "mail", name: "Mail", url: "https://mail.example/" }] }] }, { mailboxes: [
  { organization: A, kind: "person", address: "mia@alder.example" },
  { organization: B, kind: "organization", address: HELLO, named, addresses: [{ address: HELLO, organization: B }, { address: "orders@birch.example", organization: B }] }] });
const know = (named = true) => act(() => setKnown({ account: "a", address: "mia@alder.example", suite: suite(named), asked: null, slot: null }));
const mia = { id: "m", name: "Mia Alder", email: "mia@alder.example", textSignature: "Mia signs", htmlSignature: "", mayDelete: false };
const hello = { id: "h", name: "Birch Foods", email: HELLO, textSignature: "", htmlSignature: "", mayDelete: false };
const orders = { id: "o", name: "Birch Orders", email: "orders@birch.example", textSignature: "", htmlSignature: "", mayDelete: false };
const people = (...list: object[]) => act(() => { useIdentityStore.setState({ identities: list } as never); useAuthStore.setState({ identities: list, primaryIdentity: list[0] } as never); });

beforeEach(() => {
  toasts.error.mockClear(); sessionStorage.clear();
  useAccountStore.setState({ activeAccountId: "a", accounts: [{ id: "a", label: "Mia", email: "mia@alder.example", username: "mia@alder.example", displayName: "Mia Alder", serverUrl: "https://mail.example", avatarColor: "#336699", cookieSlot: 0, isConnected: true, isDefault: true }] } as never);
  useAuthStore.setState({ activeAccountId: "a", client: null } as never);
  people(mia, hello, orders); know();
});
afterEach(cleanup);

const from = () => (screen.getByTestId("composer-from") as HTMLSelectElement).selectedOptions[0]?.textContent;
const missing = () => document.querySelector("[data-composer-no-sender]")?.textContent ?? null;
const mail = (to: string, sender = "cy@else.example") => ({ from: [{ email: sender }], to: [{ email: to }], subject: "Hi", sharedMailboxEmail: HELLO });

it("starts a new mail from the open mailbox, without the person's signature", () => {
  render(<EmailComposer composeFromAccountEmail={HELLO} />);
  expect(from()).toBe("Birch Foods <hello@birch.example>"); expect(missing()).toBeNull(); expect(document.body.textContent).not.toContain("Mia signs");
});
it("offers in From only the addresses of the mailbox the text was started in", () => {
  const offered = () => [...(screen.getByTestId("composer-from") as HTMLSelectElement).options].map((one) => one.textContent).filter((one) => one?.includes("@"));
  render(<EmailComposer composeFromAccountEmail={HELLO} />); expect(offered()).toEqual(["Birch Foods <hello@birch.example>", "Birch Orders <orders@birch.example>"]); cleanup();
  const other = { ...mia, id: "m2", email: "mia@else.example" }; people(mia, other, hello, orders);
  render(<EmailComposer />); expect(offered()).toEqual(["Mia Alder <mia@alder.example>", "Mia Alder <mia@else.example>"]); cleanup();
  render(<EmailComposer mode="reply" replyTo={{ ...mail("orders@birch.example"), sharedMailboxEmail: undefined }} />);
  expect(from()).toBe("Birch Orders <orders@birch.example>"); expect(offered()).not.toContain("Birch Foods <hello@birch.example>"); cleanup();
  know(false); render(<EmailComposer />); expect(offered()).toHaveLength(4);
});
it("answers and forwards from the address the mail came to, else from the mailbox's own", () => {
  for (const mode of ["reply", "replyAll", "forward"] as const) {
    for (const [to, wanted] of [["orders@birch.example", "Birch Orders <orders@birch.example>"], ["list@else.example", "Birch Foods <hello@birch.example>"], ["mia@alder.example", "Birch Foods <hello@birch.example>"]]) {
      render(<EmailComposer mode={mode} composeFromAccountEmail={HELLO} replyTo={mail(to)} />);
      expect([mode, to, from()]).toEqual([mode, to, wanted]); expect(document.body.textContent).not.toContain("Mia signs"); cleanup();
    }
  }
});
it("says so when no sender is known, and sends nothing until one is picked", async () => {
  people(mia); const onSend = vi.fn();
  render(<EmailComposer composeFromAccountEmail={HELLO} onSend={onSend} prefill={{ to: ["cy@else.example"], subject: "Hi", body: "Text" } as never} />);
  expect(missing()).toContain(HELLO); expect(from()).toBe(HELLO); expect(document.body.textContent).not.toContain("Mia signs");
  const send = () => fireEvent.click(document.querySelector<HTMLButtonElement>('[data-testid="composer-send"], [data-tour="send-button"]')!);
  send(); await waitFor(() => expect(toasts.error).toHaveBeenCalledWith(expect.stringContaining(HELLO)));
  expect(onSend).not.toHaveBeenCalled();
  fireEvent.change(screen.getByTestId("composer-from"), { target: { value: "m" } });
  expect(missing()).toBeNull(); expect(from()).toContain("mia@alder.example");
});
it("takes the sender when the addresses or Accounts are late", () => {
  people(mia); render(<EmailComposer composeFromAccountEmail={HELLO} />); expect(missing()).toBeTruthy();
  people(mia, hello); expect(missing()).toBeNull(); expect(from()).toContain(HELLO); cleanup();
  act(() => setKnown(null)); render(<EmailComposer mode="reply" composeFromAccountEmail={HELLO} replyTo={mail("mia@alder.example")} />);
  know(); expect(from()).toContain(HELLO);
});
it("keeps the sender a text was started with when another mailbox is opened", () => {
  const { rerender } = render(<EmailComposer composeFromAccountEmail="mia@alder.example" />); expect(from()).toContain("mia@alder.example");
  rerender(<EmailComposer composeFromAccountEmail={HELLO} />); expect(from()).toContain("mia@alder.example"); cleanup();
  const second = render(<EmailComposer composeFromAccountEmail={HELLO} />);
  second.rerender(<EmailComposer composeFromAccountEmail="mia@alder.example" />); expect(from()).toContain(HELLO);
});
it("keeps it for a saved draft and for a text that is brought back", () => {
  const data = { to: "", cc: "", bcc: "", subject: "", body: "", showCc: false, showBcc: false, subAddressTag: "", mode: "compose" as const, draftId: null, selectedIdentityId: null };
  const shows = (more: object, open = HELLO) => { render(<EmailComposer composeFromAccountEmail={open} initialData={{ ...data, ...more }} />); const seen = from(); cleanup(); return seen; };
  expect(shows({ startedIn: null })).toContain("mia@alder.example"); expect(shows({ startedIn: HELLO }, "mia@alder.example")).toContain(HELLO);
  expect(shows({ draftId: "d", selectedIdentityId: "o", draftAccountId: "b" })).toContain("orders@"); expect(shows({ draftId: "d" })).toContain("mia@alder.example");
  people(mia); render(<EmailComposer composeFromAccountEmail={HELLO} initialData={{ ...data, draftId: "d", draftAccountId: "b" }} />); expect(missing()).toBeTruthy();
});
it("changes nothing for a mailbox without a name", () => {
  know(false); render(<EmailComposer composeFromAccountEmail={HELLO} />); expect(from()).toContain("mia@alder.example"); expect(missing()).toBeNull();
  expect(sendersIn(HELLO, [mia, hello], {})).toEqual([mia, hello]); expect(ownAddressesIn(HELLO)).toEqual([HELLO]); expect(ownAddressesIn(undefined)).toBeUndefined();
});
it("answers quickly from the mailbox too, and to the other side of our own mail", () => {
  const quick = (mail: object, list = [mia, hello, orders]) => quickReplyEnvelope(mail as never, sendersIn(HELLO, list, mail as never), null, ownAddressesIn(HELLO));
  const got = quick({ from: [{ email: "cy@else.example" }], to: [{ email: "mia@alder.example" }] }); expect(got.sendingIdentity).toBe(hello); expect(got.primaryIdentity).toBe(hello);
  const ours = quick({ from: [{ email: "orders@birch.example" }], to: [{ email: "cy@else.example" }] }); expect(ours.recipients).toEqual(["cy@else.example"]); expect(ours.sendingIdentity).toBe(orders);
  expect(sendersIn(HELLO, [mia], {})).toEqual([]); expect(draftSendersIn(HELLO, [mia], {})[0].email).toBe(HELLO);
  expect(senderOf({ address: HELLO, addresses: [HELLO, "orders@birch.example"] }, [mia, orders])).toBeNull();
});
it("remembers the names for a reload of this tab, for the same sign-in only", () => {
  useKnown.setState({ known: null }); restoreKnown("b"); expect(useKnown.getState().known).toBeNull(); restoreKnown("a"); expect(useKnown.getState().known?.suite.mailboxes).toHaveLength(2);
  setKnown(null); restoreKnown("a"); expect(useKnown.getState().known).toBeNull();
});
it("lists the open mailbox's apps, else the first organization with Mail", () => {
  const one = suite(), [alder, birch] = one.organizations;
  expect(appsOrganization(one, birch, A)).toBe(birch); expect(appsOrganization(one, null, null)).toBe(birch); expect(appsOrganization(one, null, A)).toBe(birch); expect(alder.apps).toEqual([]);
});

const own = (id: string, role: string | null, name: string, unread = 0) => ({ id, name, role, parentId: null, sortOrder: 0, totalEmails: 1, unreadEmails: unread, isSubscribed: true, myRights: { mayAddItems: true } });
const theirs = (id: string, role: string | null, name: string, unread = 0) => ({ ...own("b:" + id, role, name, unread), originalId: id, accountId: "b", accountName: HELLO, isShared: true });
const folders = [own("in", "inbox", "Inbox", 14), own("mine", null, "Travel"), theirs("in", "inbox", "Inbox", 2), theirs("sent", "sent", "Sent"), theirs("orders", null, "Orders")] as never[];
const open = (selectedMailbox: string) => act(() => useEmailStore.setState({ mailboxes: folders, selectedMailbox, selectedKeyword: null, viewingAccountId: null, scheduledAccountScope: null } as never));
const listed = () => [...document.querySelectorAll("[data-mailbox-id]")].map((row) => row.getAttribute("data-mailbox-id"));

it("shows only the open mailbox's folders, and the person's again after going back", () => {
  const onCreateFolder = vi.fn(), sidebar = (id: string) => <Sidebar framed mailboxes={folders} selectedMailbox={id} onCreateFolder={onCreateFolder} />;
  open("in"); const { rerender } = render(sidebar("in")); expect(listed()).toEqual(expect.arrayContaining(["in", "mine"]));
  open("b:in"); rerender(sidebar("b:in")); expect(listed()).toEqual(["b:in", "b:sent", "b:orders"]); expect(document.body.textContent).not.toContain("14"); expect(screen.queryByTestId("section-shared")).toBeNull();
  fireEvent.click(screen.getByTitle(/create_folder/)); expect(onCreateFolder).toHaveBeenCalledWith("b");
  open("in"); rerender(sidebar("in")); expect(listed()).toEqual(expect.arrayContaining(["in", "mine"]));
  know(false); open("b:in"); rerender(sidebar("b:in")); expect(listed()).toEqual(expect.arrayContaining(["in", "mine"]));
});
it("searches only the open mailbox", () => {
  const client = { getAccountId: () => "a" } as never, asked = () => tagViewAccounts(() => useEmailStore.getState(), client).map((one) => one.jmapAccountId);
  useAuthStore.setState({ client } as never);
  open("in"); expect(asked()).toEqual(["a", "b"]); open("b:sent"); expect(asked()).toEqual(["b"]); know(false); expect(asked()).toEqual(["a", "b"]);
});
it("leaves no organization's name in the tab after signing out", async () => {
  expect(sessionStorage.getItem("owni_suite")).toContain("Birch Foods");
  (await import("@/lib/sign-out-cleanup")).clearSessionHandoffs(); expect(sessionStorage.getItem("owni_suite")).toBeNull();
});

it("counts the unread mail of every named mailbox, the same number whichever is open", async () => {
  const { useAllInboxesUnread } = await import("@/hooks/use-all-inboxes-unread"), { useAppBadgeWorkerState } = await import("@/hooks/use-app-badge-worker");
  const written: { logins: Record<string, object> }[] = [];
  vi.stubGlobal("caches", { open: async () => ({ put: async (_: string, answer: Response) => { written.push(JSON.parse(await answer.text())); } }) });
  const Count = () => { const count = useAllInboxesUnread(); useAppBadgeWorkerState(count, true); return <output>{count}</output>; };
  const shown = () => document.querySelector("output")!.textContent;
  useAuthStore.setState({ username: "mia@alder.example", client: { getAccountId: () => "a" } } as never);
  open("in"); render(<Count />); expect(shown()).toBe("16");
  await waitFor(() => expect(written.at(-1)?.logins["mia@alder.example"]).toEqual({ accountId: "a", unread: 14, boxes: { b: 2 } }));
  open("b:in"); expect(shown()).toBe("16"); open("b:sent"); expect(shown()).toBe("16");
  know(false); expect(shown()).toBe("14");
  await waitFor(() => expect(written.at(-1)?.logins["mia@alder.example"]).toEqual({ accountId: "a", unread: 14 }));
  know(); act(() => useKnown.setState({ known: null })); cleanup(); render(<Count />); expect(shown()).toBe("16"); // A reload of the tab.
  vi.unstubAllGlobals();
});
it("shows in the list where the new mail is, and nothing new without a named mailbox", async () => {
  const { AccountSwitcher } = await import("@/components/layout/account-switcher"), { useKnownSuite } = await import("@/lib/owni/use-suite");
  const Box = () => <AccountSwitcher variant="expanded" suite={useKnownSuite()} />;
  const rows = () => { render(<Box />); fireEvent.click(screen.getByRole("button", { expanded: false })); const text = screen.getAllByRole("menuitem").map((row) => row.textContent); cleanup(); return text; };
  open("in"); const named = rows();
  expect(named.find((row) => row?.includes("Birch Foods"))).toContain("Birch Foods2"); expect(named.find((row) => row?.includes("mia@"))).toContain("14");
  know(false); expect(rows().join()).not.toMatch(/14|Birch/);
});

it("knows which organizations' mailboxes a device should hear of, named or not", async () => {
  const { pushedOrganizations } = await import("@/lib/owni/pushed-organizations"); let given = ["a", "b"];
  const all = [{ id: "a", name: "mia@alder.example" }, { id: "b", name: "Hello@birch.example" }, { id: "c", name: "else@cedar.example" }];
  const client = { getSharedAccounts: () => all.filter((one) => given.includes(one.id)), hasAccountCapability: () => true } as never;
  expect(pushedOrganizations(client, "a")).toBe("b"); know(false); expect(pushedOrganizations(client, "a")).toBe("b");
  given = ["a", "c"]; expect(pushedOrganizations(client, "a")).toBe("");
  expect(pushedOrganizations(client, "other")).toBeNull(); act(() => setKnown(null)); expect(pushedOrganizations(client, "a")).toBeNull();
});
it("keeps the mailboxes when Accounts answers without them, so the sender stays right", async () => {
  const { useSuite } = await import("@/lib/owni/use-suite");
  const bare = readSuite({ organizations: [{ id: B, name: "Birch Foods", products: [] }] }, null); expect(bare.mailboxesKnown).toBe(false);
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(bare), { status: 200 })));
  const Load = () => { useSuite(); return null; };
  render(<Load />); await waitFor(() => expect(useKnown.getState().known?.suite.organizations).toHaveLength(1));
  expect(useKnown.getState().known?.suite.mailboxes).toHaveLength(2); vi.unstubAllGlobals();
});
