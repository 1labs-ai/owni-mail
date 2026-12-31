"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// What Owni Mail shows around the folders: name, account, search, compose, settings.
// The folders stay Bulwark's own, with their menus, drag and drop, tags and shared
// mail; owni-sidebar.css gives them our look.
import { memo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { AccountSwitcher } from "@/components/layout/account-switcher";
import { useMailCommand } from "@/hooks/use-all-accounts";
import { useAskedMailbox, useMailboxTakenAway } from "@/lib/owni/open-mailbox";
import { askedMailbox, askedMailboxOpened, useSuite } from "@/lib/owni/use-suite";
import { useSharedTheme } from "@/lib/owni/use-shared-theme";
import { useUIStore } from "@/stores/ui-store";
import { AppsMenu } from "./apps-menu";
import { OwniIcon, type OwniIconName } from "./icons";
import "./owni-sidebar.css";

const Row = ({ icon, label, folded, run, className = "" }: { icon: OwniIconName; label: string; folded: boolean; run: () => void; className?: string }) => (
  <button type="button" className={"owni-row " + className} aria-label={folded ? label : undefined} title={folded ? label : undefined} onClick={run}>
    <OwniIcon name={icon} />{!folded && <span>{label}</span>}
  </button>
);

const Head = memo(function Head({ folded, phone, onCompose, onClose }: { folded: boolean; phone: boolean; onCompose: () => void; onClose: () => void }) {
  useSharedTheme();
  const suite = useSuite();
  useAskedMailbox(askedMailbox(suite?.suite), askedMailboxOpened);
  useMailboxTakenAway(suite?.suite ?? null);
  const t = useTranslations("sidebar"), command = useMailCommand(), toggle = useUIStore(state => state.toggleSidebarCollapsed);
  return <>
    <div className="owni-head">
      {!folded && <span className="owni-word" role="img" aria-label="Owni Mail"><strong>owni<i>.</i></strong>mail</span>}
      <span className="owni-tools"><AppsMenu view={suite} />
      <button type="button" className="owni-tool" onClick={phone ? onClose : toggle} aria-label={phone ? t("close") : folded ? t("expand_tooltip") : t("collapse_tooltip")}><OwniIcon name={phone ? "close" : "fold"} /></button></span>
    </div>
    <div className="owni-account"><AccountSwitcher variant={folded ? "rail" : "expanded"} suite={suite} /></div>
    <Row icon="search" label={t("mobile.search")} folded={folded} run={() => { if (phone) onClose(); command("search"); }} />
    <Row icon="compose" label={t("compose")} folded={folded} run={onCompose} className="owni-compose" />
  </>;
});

const Foot = memo(function Foot({ folded }: { folded: boolean }) {
  const t = useTranslations("sidebar"), router = useRouter();
  return <div className="owni-foot"><Row icon="settings" label={t("settings")} folded={folded} run={() => router.push("/settings")} /></div>;
});

export function OwniSidebar({ folded, phone, onCompose, onClose, children }: { folded: boolean; phone: boolean; onCompose: () => void; onClose: () => void; children: ReactNode }) {
  return <div className="owni-sidebar" data-folded={folded || undefined}>
    <Head folded={folded} phone={phone} onCompose={onCompose} onClose={onClose} />
    <div className="owni-folders">{children}</div>
    <Foot folded={folded} />
  </div>;
}
