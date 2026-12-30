// Owni's change to Bulwark Webmail, 31 December 2026.
// The daily folders in one fixed order, whatever order the server gives them.
const ORDER = ["inbox", "drafts", "sent", "scheduled", "archive", "junk", "spam", "trash"];
const place = (role?: string | null) => { const at = ORDER.indexOf(role ?? ""); return at < 0 ? ORDER.length : at; };

export const inDailyOrder = <T extends { role?: string | null }>(folders: T[]): T[] => [...folders].sort((a, b) => place(a.role) - place(b.role));
