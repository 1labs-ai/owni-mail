// Owni's change to Bulwark Webmail, 31 December 2026.
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }), usePathname: () => "/" }));
vi.mock("@/hooks/use-config", async (original) => ({ ...(await original<object>()), useConfig: () => ({ owniAccounts: true }) }));
const ask = vi.hoisted(() => vi.fn());
vi.mock("@/lib/browser-navigation", async (original) => ({ ...(await original<object>()), apiFetch: ask }));

const { AccountSwitcher } = await import("@/components/layout/account-switcher");
const { useAccountStore } = await import("@/stores/account-store");
const { useAuthStore } = await import("@/stores/auth-store");
const { useEmailStore } = await import("@/stores/email-store");
const { useReceivedBy } = await import("./received-by");
const { readSuite } = await import("@/lib/owni/suite");
const { askedMailbox, askedMailboxOpened, rememberOrganization, useSuite } = await import("@/lib/owni/use-suite");
const { openSharedAddress, pageLoad, useAskedMailbox, useMailboxTakenAway } = await import("@/lib/owni/open-mailbox");

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const suiteWith = (named: boolean, birch = true) => readSuite({ organizations: [{ id: A, name: "Alder Studio" }, { id: B, name: "Birch Foods" }] }, { mailboxes: [
  { organization: A, kind: "person", address: "mia@alder.example", addresses: [{ address: "mia@alder.example", organization: A }, { address: "mia@birch.example", organization: B }] },
  ...(birch ? [{ organization: B, kind: "organization", address: "hello@birch.example", addresses: [{ address: "hello@birch.example", organization: B }], named }] : [])] });
const own = { id: "in", name: "Inbox", role: "inbox", accountId: "a", accountName: "mia@alder.example", isShared: false, unreadEmails: 0 };
const birch = [{ ...own, id: "b:in", accountId: "b", accountName: "hello@birch.example", isShared: true }, { ...own, id: "b:sent", role: "sent", accountId: "b", accountName: "hello@birch.example", isShared: true }];
const folder = { ...own, id: "c:in", accountId: "c", accountName: "team@cedar.example", isShared: true };
const show = (state: object) => act(() => { useEmailStore.setState(state as never); });
const commands: string[] = [], take = (event: Event) => { commands.push((event as CustomEvent<string>).detail); event.preventDefault(); };

let answer = suiteWith(true);
beforeEach(() => {
  commands.length = 0; answer = suiteWith(true); ask.mockImplementation(async () => Response.json(answer)); sessionStorage.clear();
  window.addEventListener("bulwark:app-command", take);
  useAccountStore.setState({ activeAccountId: "a", accounts: [{ id: "a", label: "Mia", email: "mia@alder.example", username: "mia@alder.example", displayName: "Mia Alder", serverUrl: "https://mail.example", avatarColor: "#336699", cookieSlot: 0, isConnected: true, isDefault: true }] } as never);
  useAuthStore.setState({ activeAccountId: "a", client: null } as never);
  useEmailStore.setState({ mailboxes: [own, ...birch, folder], selectedMailbox: "in", selectedKeyword: null, viewingAccountId: null, scheduledAccountScope: null, listError: null } as never);
});
afterEach(() => window.removeEventListener("bulwark:app-command", take));

function Page() { const suite = useSuite(); return <AccountSwitcher variant="expanded" suite={suite} />; }
const button = () => screen.getByTestId("account-switcher");
const settled = () => act(async () => { await new Promise((done) => setTimeout(done, 20)); });

it("names the organization over its own mailbox only, in every folder of it, and leads back to the person's", async () => {
  render(<Page />); await settled();
  expect(button()).toHaveTextContent("Mia Alder"); expect(button()).not.toHaveTextContent("Birch");
  for (const id of ["b:in", "b:sent"]) { show({ selectedMailbox: id }); expect(button()).toHaveTextContent("hello@birch.exampleBirch Foods"); expect(button()).not.toHaveTextContent("Mia"); }
  fireEvent.click(button());
  expect(screen.getByText("sign_out_of", { exact: false })).toBeTruthy();
  const back = screen.getByTestId("account-option"); expect(back).toHaveTextContent("Mia Alder"); expect(back).not.toBeDisabled();
  fireEvent.click(back); expect(commands).toEqual(["account-inbox"]);
  show({ selectedMailbox: "in" }); expect(button()).toHaveTextContent("Mia Alder");
  show({ selectedMailbox: "c:in" }); expect(button()).toHaveTextContent("Mia Alder");
});
it("in the Mac app offers no other organization than the one of its square, but always a way to that one", async () => {
  const agent = vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 OwniMac/2.2.3");
  const rows = () => [screen.queryByTestId("account-option")?.textContent?.includes("Mia Alder") ?? false, !!screen.queryByText("Change organization")];
  sessionStorage.setItem("owni_organization", B); render(<Page />); await settled(); fireEvent.click(button());
  expect(rows()).toEqual([true, true]); // The square says Birch, but the person's own mailbox is open.
  show({ selectedMailbox: "b:in" }); expect(rows()).toEqual([false, false]); expect(screen.getByTestId("manage-accounts")).toBeTruthy();
  agent.mockReturnValue("Mozilla/5.0"); show({ selectedMailbox: "b:sent" }); show({ mailboxes: [own, ...birch] }); expect(rows()).toEqual([true, false]);
  agent.mockRestore();
});
it("in the Mac app the person's own mailbox stands alone while the square says an organization without one", async () => {
  const agent = vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 OwniMac/2.2.3");
  sessionStorage.setItem("owni_organization", A); render(<Page />); await settled(); fireEvent.click(button());
  expect(screen.getByTestId("account-option")).toHaveTextContent("Mia Alder"); expect(screen.queryByText("Change organization")).toBeNull(); agent.mockRestore();
});
it("loads the page again for a mailbox the person was let into after it was loaded", async () => {
  const go = vi.spyOn(pageLoad, "go").mockImplementation(() => {}); show({ mailboxes: [own] }); render(<Page />); await settled(); fireEvent.click(button());
  fireEvent.click(screen.getByRole("menuitem", { name: /Birch Foods/ })); expect(go).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`/\\?organization=${B}$`))); expect(commands).toEqual([]);
  show({ mailboxes: [own, ...birch] }); fireEvent.click(button()); fireEvent.click(screen.getByRole("menuitem", { name: /Birch Foods/ })); expect(go).toHaveBeenCalledTimes(1); expect(commands).toEqual(["owni-mailbox"]); go.mockRestore();
});
it("changes nothing while no mailbox is named", async () => {
  answer = suiteWith(false); render(<Page />); await settled();
  for (const id of ["in", "b:in", "c:in"]) { show({ selectedMailbox: id }); expect(button()).toHaveTextContent("Mia Alder"); expect(button()).not.toHaveTextContent("Birch"); }
  fireEvent.click(button()); expect(screen.queryByText("Change organization")).toBeNull(); expect(screen.getByTestId("account-option")).toBeDisabled();
});
it("knows the open mailbox by its folder, not in a tag or a view over several", () => {
  const at = (more: object) => openSharedAddress({ ...useEmailStore.getState(), ...more } as never);
  expect(at({ selectedMailbox: "b:sent" })).toBe("hello@birch.example"); expect(at({ selectedMailbox: "in" })).toBeNull();
  expect(at({ selectedMailbox: "b:in", selectedKeyword: "blue" })).toBeNull(); expect(at({ selectedMailbox: "unified-inbox" })).toBeNull();
  expect(at({ selectedMailbox: "__scheduled__", scheduledAccountScope: "b" })).toBe("hello@birch.example");
});
it("says whose address a mail came to in the mixed mailbox, not in an organization's", async () => {
  const mail = { to: [{ email: "mia@birch.example" }] }; render(<Page />); await settled();
  const { result } = renderHook(() => useReceivedBy(mail as never));
  expect(result.current).toHaveLength(1); show({ selectedMailbox: "b:in" }); expect(result.current).toBeNull();
});
it("opens the mailbox the address asks for when its folders are there, and again when the page then chooses its own first folder", () => {
  vi.useFakeTimers();
  try {
    history.replaceState(null, "", "/?organization=" + B); rememberOrganization(true); history.replaceState(null, "", "/");
    expect(askedMailbox(suiteWith(false))).toBeNull(); expect(askedMailbox(suiteWith(true))).toBe("hello@birch.example");
    const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    show({ mailboxes: [own] });
    renderHook(() => useAskedMailbox(askedMailbox(suiteWith(true)), askedMailboxOpened));
    expect(commands).toEqual([]); show({ mailboxes: [own, ...birch] }); expect(commands).toEqual(["owni-mailbox"]);
    show({ selectedMailbox: "b:in" }); wait(500); show({ selectedMailbox: "in" }); expect(commands).toHaveLength(2);
    // Nobody took the command: asked again.
    wait(1500); expect(commands).toHaveLength(3);
    show({ selectedMailbox: "b:in" }); wait(1500); expect(askedMailbox(suiteWith(true))).toBeNull();
    show({ selectedMailbox: "in" }); wait(20_000); expect(commands).toHaveLength(3);
  } finally { vi.useRealTimers(); }
});
it("does not turn back what the person chooses, and does not try for ever", () => {
  vi.useFakeTimers();
  try {
    const opened = vi.fn(), { unmount } = renderHook(() => useAskedMailbox("hello@birch.example", opened));
    show({ selectedMailbox: "b:in" }); fireEvent.pointerDown(document.body); expect(opened).toHaveBeenCalledTimes(1);
    show({ selectedMailbox: "in" }); act(() => { vi.advanceTimersByTime(20_000); }); expect(commands).toHaveLength(1); unmount();
    commands.length = 0; opened.mockClear(); renderHook(() => useAskedMailbox("hello@birch.example", opened));
    act(() => { vi.advanceTimersByTime(60_000); }); expect(commands).toHaveLength(10); expect(opened).toHaveBeenCalledTimes(1);
  } finally { vi.useRealTimers(); }
});
it("does not open a mailbox later that had no name when its organization was asked for", async () => {
  history.replaceState(null, "", "/?organization=" + B); rememberOrganization(true); history.replaceState(null, "", "/");
  answer = suiteWith(false); render(<Page />); await settled();
  expect(askedMailbox(suiteWith(true))).toBeNull();
});
it("goes back to the person's inbox when the mailbox is taken away, and asks the server when Accounts or a refusal hints at it", async () => {
  const fetchMailboxes = vi.fn(async () => {}); useAuthStore.setState({ client: {} } as never); show({ fetchMailboxes, selectedMailbox: "b:in" });
  const { rerender } = renderHook(({ suite }) => useMailboxTakenAway(suite), { initialProps: { suite: suiteWith(true) } });
  show({ listError: "accountNotFound" }); await waitFor(() => expect(fetchMailboxes).toHaveBeenCalledTimes(1));
  rerender({ suite: suiteWith(true, false) }); expect(fetchMailboxes).toHaveBeenCalledTimes(2); expect(commands).toEqual([]);
  // What the store does with folders that are gone.
  show({ mailboxes: [own, folder], selectedMailbox: "in" }); await waitFor(() => expect(commands).toEqual(["account-inbox"]));
});
it("leaves other shared mailboxes and a change of sign-in alone", async () => {
  renderHook(() => useMailboxTakenAway(suiteWith(true))); show({ selectedMailbox: "c:in" }); show({ mailboxes: [own], selectedMailbox: "in" });
  show({ mailboxes: [own, ...birch], selectedMailbox: "b:in" }); show({ mailboxes: [], selectedMailbox: "" }); await settled(); expect(commands).toEqual([]);
});
