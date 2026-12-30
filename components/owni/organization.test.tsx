// Owni's change to Bulwark Webmail, 31 December 2026.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { logoAddress, readSuite } from "@/lib/owni/suite";
import type { SuiteView } from "@/lib/owni/use-suite";
import { AppsMenu } from "./apps-menu";
import { OrganizationMark, OrganizationRows } from "./organization";

const id = (n: number) => `${n}1111111-1111-4111-8111-111111111111`;
const app = (key: string, n: number) => ({ key, name: "Owni " + key, line: key + " line", url: `https://${key}.example/?organization=${id(n)}` });
const suite = readSuite({ accounts_url: "https://accounts.example/", organizations: [
  { id: id(1), name: "Alder Studio", logo: true, products: [app("mail", 1), app("connect", 1)] },
  { id: id(2), name: "Birch Foods", products: [app("mail", 2)] },
  { id: id(3), name: "Cedar Club", products: [app("connect", 3)] },
  { id: id(4), name: "Dune Works", products: [] }] });
const view: SuiteView = { address: "mia@alder.example", suite, organization: suite.organizations[0], appsOf: suite.organizations[0], logo: logoAddress };

it("offers the other organizations as links, and says when another app opens", () => {
  render(<OrganizationRows view={view} />);
  expect(screen.getAllByRole("menuitem").map(row => row.textContent)).toEqual(["BFBirch Foods", "CCCedar ClubOpens Owni connect"]);
  expect(screen.getAllByRole("menuitem")[0].getAttribute("href")).toBe(app("mail", 2).url);
});
it("offers no other organization until the mailboxes are known", () => {
  const { container } = render(<OrganizationRows view={{ ...view, organization: null }} />); expect(container.innerHTML).toBe("");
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
