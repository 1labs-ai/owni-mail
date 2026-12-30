// Owni's change to Bulwark Webmail, 30 December 2026.
// One light or dark choice for all Owni products, kept in the cookie "owni_theme".
export const SHARED_THEME = "owni_theme";
export type SharedTheme = "light" | "dark" | "system";

export function sharedTheme(cookies: string): SharedTheme | null {
  const value = cookies.match(/(?:^|;\s*)owni_theme=(light|dark|device)(?:;|$)/)?.[1];
  return value === "device" ? "system" : (value as "light" | "dark" | undefined) ?? null;
}

/** The cookie to write, for the products beside this one: `domain` is their common ending, empty for this address only. */
export const themeCookie = (theme: SharedTheme, domain: string, secure: boolean) =>
  `${SHARED_THEME}=${theme === "system" ? "device" : theme}; Path=/; Max-Age=31536000; SameSite=Lax${domain ? "; Domain=" + domain : ""}${secure ? "; Secure" : ""}`;

/** The common ending of the products' addresses: "mail.example.com" shares with "example.com". Empty for a bare name or a number. */
export function sharedDomain(host: string): string {
  const parts = host.split(".");
  return parts.length > 2 && !/^[\d.]+$/.test(host) ? parts.slice(1).join(".") : "";
}
