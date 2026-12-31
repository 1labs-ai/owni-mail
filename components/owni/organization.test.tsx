// Owni's change to Bulwark Webmail, 31 December 2026.
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { Mailbox } from "@/lib/jmap/types";
import { takeWantedInbox } from "@/lib/owni/open-mailbox";
import { logoAddress, readSuite } from "@/lib/owni/suite";
import type { SuiteView } from "@/lib/owni/use-suite";
import { AppsMenu } from "./apps-menu";
import { OpenMailboxLine, OrganizationMark, OrganizationRows } from "./organization";

const id = (n: number) => `${n}1111111-1111-4111-8111-111111111111`;
const app = (key: string, n: number) => ({ key, name: "Owni " + key, line: key + " line", url: `https://${key}.example/?organization=${id(n)}` });
const suite = readSuite({ accounts_url: "https://accounts.example/", organizations: [
  { id: id(1), name: "Alder Studio", logo: true, products: [app("mail", 1), app("connect", 1)] },
  { id: id(2), name: "Birch Foods", products: [app("mail", 2)] },
  { id: id(3), name: "Cedar Club", products: [app("connect", 3)] },
  { id: id(4), name: "Dune Works", products: [] }] }, { mailboxes: [
  { organization: id(1), kind: "person", address: "mia@alder.example" },
  { organization: id(2), kind: "organization", address: "hello@birch.example", named: true },
  { organization: id(3), kind: "organization", address: "club@cedar.example", named: true },
  { organization: id(4), kind: "organization", address: "all@dune.example" }] });
const view: SuiteView = { address: "mia@alder.example", mailbox: null, suite, organization: suite.organizations[0], appsOf: suite.organizations[0], logo: logoAddress };

it("offers the other named mailboxes and opens one as a folder of the mail page", () => {
  const close = vi.fn(), commands: string[] = [], take = (event: Event) => { commands.push((event as CustomEvent<string>).detail); event.preventDefault(); };
  window.addEventListener("bulwark:app-command", take);
  const { rerender } = render(<OrganizationRows view={{ ...view, organization: null }} close={close} />);
  expect(screen.getAllByRole("menuitem").map(row => row.textContent)).toEqual(["BFBirch Foodshello@birch.example", "CCCedar Clubclub@cedar.example"]);
  fireEvent.click(screen.getAllByRole("menuitem")[1]);
  expect(close).toHaveBeenCalled(); expect(commands).toEqual(["owni-mailbox"]);
  const inbox = (accountName: string, isShared = true) => ({ id: accountName, role: "inbox", accountName, isShared });
  const folders = [inbox("mia@alder.example", false), inbox("hello@birch.example"), inbox("Club@cedar.example")] as unknown as Mailbox[];
  expect(takeWantedInbox(folders)).toBe("Club@cedar.example"); expect(takeWantedInbox(folders)).toBeNull();
  rerender(<OrganizationRows view={{ ...view, organization: suite.organizations[1], mailbox: "hello@birch.example" }} close={close} />);
  expect(screen.getAllByRole("menuitem").map(row => row.querySelector("b")!.textContent)).toEqual(["Cedar Club"]);
  window.removeEventListener("bulwark:app-command", take);
});
it("offers nothing until Accounts names a mailbox", () => {
  const plain = { ...suite, mailboxes: suite.mailboxes.map(box => ({ ...box, named: false })) };
  const { container } = render(<OrganizationRows view={{ ...view, suite: plain, organization: null }} close={() => {}} />); expect(container.innerHTML).toBe("");
});
it("shows letters when the logo does not load", () => {
  const { container } = render(<OrganizationMark organization={suite.organizations[0]} view={view} />);
  fireEvent.error(container.querySelector("img")!); expect(container.textContent).toBe("AS");
});
it("lists only the current organization's apps, and stays away until Accounts answers", () => {
  const { rerender } = render(<AppsMenu view={null} />); expect(screen.queryByRole("button")).toBeNull();
  rerender(<AppsMenu view={view} />); fireEvent.click(screen.getByRole("button", { name: "Owni apps" }));
  expect(screen.getAllByRole("menuitem").map(row => row.querySelector("b")!.textContent)).toEqual(["Owni mail", "Owni connect", "Owni Accounts"]);
  fireEvent.keyDown(document, { key: "Escape" }); expect(screen.queryByRole("menu")).toBeNull();
});
it("says whose apps it lists when the mailbox's organization is not known, and changes only the list", () => {
  const { container } = render(<AppsMenu view={{ ...view, organization: null, appsOf: null }} />); fireEvent.click(screen.getByRole("button", { name: "Owni apps" }));
  expect(screen.getByText("Apps in Alder Studio")).toBeTruthy(); fireEvent.click(screen.getByRole("menuitem", { name: /Birch Foods/ }));
  expect(screen.getByText("Apps in Birch Foods")).toBeTruthy(); expect(screen.queryByText("Owni connect")).toBeNull();
  expect(container.querySelector("owni-switcher")).toBeTruthy();
});
it("names the open organization's mailbox and folder on a phone, and says nothing in the person's own", () => {
  const { container, rerender } = render(<OpenMailboxLine view={{ ...view, organization: suite.organizations[1], mailbox: "hello@birch.example" }} folder="Inbox" />);
  expect(container.textContent).toBe("Inboxhello@birch.example");
  for (const own of [null, { ...view, organization: null }, view]) { rerender(<OpenMailboxLine view={own} folder="Inbox" />); expect(container.innerHTML).toBe(""); }
});
