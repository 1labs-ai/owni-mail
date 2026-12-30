// Owni's change to Bulwark Webmail, 30 December 2026.
// A picture kept inside a signature is sent as a part of the mail that the signature points to.
// Left as it is stored (a data: address), Gmail and Outlook would not show it.
import { generateUUID } from "@/lib/uuid";
import { parseHtmlSafely } from "@/lib/email-text";

const STORED_PICTURE = /^data:image\/(?:png|jpeg|gif|webp);base64,/i;

/** The same picture always has the same id, so a mail carries it once. */
const ids = new Map<string, string>();
function idOf(source: string): string {
  let id = ids.get(source);
  if (!id) ids.set(source, (id = `${generateUUID()}@webmail`));
  return id;
}

/** Marks stored pictures as the composer marks pasted ones (`data-cid`); its sending step then uploads and attaches them. */
export function withPictureIds(html: string): string {
  if (!/data:image\//i.test(html)) return html;
  const doc = parseHtmlSafely(`<body>${html}</body>`);
  let changed = false;
  doc.querySelectorAll("img[src]").forEach(picture => {
    const source = picture.getAttribute("src")!;
    if (picture.hasAttribute("data-cid") || !STORED_PICTURE.test(source)) return;
    picture.setAttribute("data-cid", idOf(source));
    changed = true;
  });
  return changed ? doc.body.innerHTML : html;
}
