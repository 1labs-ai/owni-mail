// Owni's change to Bulwark Webmail, 31 December 2026.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const push = vi.fn(), command = vi.fn();
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/hooks/use-all-accounts", () => ({ useMailCommand: () => command }));
vi.mock("@/components/layout/account-switcher", () => ({ AccountSwitcher: () => <p>accounts</p> }));
import { OwniSidebar } from "./owni-sidebar";

it("opens search, compose and settings around the folders", () => {
  const compose = vi.fn(), close = vi.fn();
  render(<OwniSidebar folded={false} phone onCompose={compose} onClose={close}><p>folders</p></OwniSidebar>);
  for (const name of ["compose", "settings", "mobile.search"]) fireEvent.click(screen.getByRole("button", { name }));
  expect(screen.getByText("folders")).toBeTruthy(); expect(compose).toHaveBeenCalledOnce(); expect(push).toHaveBeenCalledWith("/settings"); expect(command).toHaveBeenCalledWith("search"); expect(close).toHaveBeenCalledOnce();
});
it("names every button when folded", () => {
  render(<OwniSidebar folded phone={false} onCompose={() => {}} onClose={() => {}}><p>folders</p></OwniSidebar>);
  for (const button of screen.getAllByRole("button")) expect(button.getAttribute("aria-label")).toBeTruthy();
});
