"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// The nine dots: the Owni apps of an organization. The element is called owni-switcher as in our
// other products, because the Mac app has a rail of its own and hides it by that name.
import { createElement, useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAnchoredPosition } from "@/hooks/use-anchored-position";
import { useEscapeKey } from "@/hooks/use-dismiss";
import { useMenuNavigation } from "@/hooks/use-menu-navigation";
import { useOutsidePress } from "@/hooks/use-dismiss";
import { withBasePath } from "@/lib/browser-navigation";
import type { SuiteView } from "@/lib/owni/use-suite";
import { OrganizationMark } from "./organization";
import "./apps-menu.css";

/** The product icon from Accounts, for light and for dark. Without one only the name stands there. */
function AppIcon({ product }: { product: string }) {
  const [failed, setFailed] = useState(false), address = (dark: boolean) => withBasePath(`/api/owni/icon?product=${encodeURIComponent(product)}${dark ? "&dark=1" : ""}`);
  if (failed) return null;
  return <span className="owni-app-icon" aria-hidden="true">{[false, true].map(dark => <img key={String(dark)} src={address(dark)} alt="" data-dark={dark || undefined} onError={() => setFailed(true)} />)}</span>;
}
const Row = ({ product, name, line }: { product: string; name: string; line: string }) => <><AppIcon product={product} /><span><b>{name}</b>{line && <small>{line}</small>}</span></>;

export function AppsMenu({ view }: { view: SuiteView | null }) {
  const [open, setOpen] = useState(false), [chosen, setChosen] = useState<string | null>(null), button = useRef<HTMLButtonElement>(null), id = useId();
  const close = useCallback(() => setOpen(false), []);
  const { menuRef, onKeyDown } = useMenuNavigation<HTMLDivElement>({ open, onClose: close, triggerRef: button });
  const { style } = useAnchoredPosition(open, button, "below-start");
  useOutsidePress(open, [button, menuRef], close);
  useEscapeKey(open, close);
  if (!view) return null;
  const all = view.suite.organizations.filter(organization => organization.apps.length), accounts = view.suite.accountsUrl;
  // The heading names whose apps these are. It says nothing about the mail on the page.
  const shown = all.find(organization => organization.id === chosen) ?? view.appsOf ?? all[0];
  const others = view.organization ? [] : all.filter(organization => organization !== shown);
  if (!shown && !accounts) return null;
  return createElement("owni-switcher", null,
    <button ref={button} type="button" className="owni-tool" aria-label="Owni apps" title="Owni apps" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => { setChosen(null); setOpen(!open); }}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">{[3, 9, 15].flatMap(y => [3, 9, 15].map(x => <circle key={x + "-" + y} cx={x} cy={y} r="1.9" />))}</svg>
    </button>,
    open && createPortal(
      <div ref={menuRef} id={id} role="menu" aria-label="Owni apps" className="owni-apps" style={style} onKeyDown={onKeyDown}>
        {shown && <p>Apps in {shown.name}</p>}
        {shown?.apps.map(app => app.key === "mail"
          ? <button key={app.key} type="button" role="menuitem" aria-current="page" onClick={close}><Row product={app.key} name={app.name} line="Open now" /></button>
          : <a key={app.key} role="menuitem" href={app.url}><Row product={app.key} name={app.name} line={app.line} /></a>)}
        {others.length > 0 && <p className="owni-apps-line">Apps of another organization</p>}
        {others.map(organization => <button key={organization.id} type="button" role="menuitem" onClick={() => setChosen(organization.id)}><OrganizationMark organization={organization} view={view} small /><span><b>{organization.name}</b></span></button>)}
        {accounts && <a role="menuitem" href={accounts} className="owni-apps-line"><Row product="accounts" name="Owni Accounts" line="Profile, sign-in and people" /></a>}
      </div>, document.body));
}
