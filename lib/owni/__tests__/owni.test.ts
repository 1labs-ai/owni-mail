import { describe, expect, it } from "vitest";
import { inDailyOrder } from "../daily-order";
import { withPictureIds } from "../signature-pictures";
import { sharedDomain, sharedTheme, themeCookie } from "../theme";
import { prepareQuickReply } from "@/lib/outgoing/quick-reply";
import { rewriteInlineImages } from "@/components/email/composer-blobs";

describe("Owni Mail", () => {
  it("keeps one order for the daily folders, and loses none", () => {
    const some = ["trash", "inbox", "junk", undefined, "sent", "drafts", "inbox"].map((role, id) => ({ id, role }));
    expect(inDailyOrder(some).map(item => item.id)).toEqual([1, 6, 5, 4, 2, 0, 3]);
  });
  it("sends a signature's picture as a part, once, also in a quick reply", async () => {
    const source = "data:image/png;base64,iVBORw0KGgo=", signature = `<p>Mia</p><img src="${source}" width="96"><img src="${source}">`;
    const marked = withPictureIds(signature), ids = [...marked.matchAll(/data-cid="([^"]+)"/g)].map(found => found[1]);
    expect(ids).toHaveLength(2); expect(ids[0]).toBe(ids[1]); expect(withPictureIds("<p>Mia</p>")).toBe("<p>Mia</p>");
    expect(withPictureIds('<img src="https://example.com/a.png">')).not.toContain("data-cid");
    const reply = await prepareQuickReply({ body: "Hi", signatureIdentity: { id: "1", name: "Mia", email: "mia@alder.example", htmlSignature: signature, textSignature: "Mia" } as never, separator: true, to: ["leo@birch.example"] });
    expect(reply?.html).toContain(`data-cid="${ids[0]}"`);
    const sent = rewriteInlineImages(reply!.html!, [{ cid: ids[0], blobId: "b", type: "image/png", name: "image.png", size: 8, dataUrl: source, uploadedAt: 0 }]);
    expect(sent.html).toContain(`cid:${ids[0]}`); expect(sent.html).not.toContain("data:image"); expect(sent.attachments).toHaveLength(1);
  });
  it("reads and writes the shared theme", () => {
    expect([sharedTheme("a=1; owni_theme=device"), sharedTheme("owni_theme=dark"), sharedTheme("owni_theme=red"), sharedTheme("")]).toEqual(["system", "dark", null, null]);
    expect(themeCookie("system", "", false)).toBe("owni_theme=device; Path=/; Max-Age=31536000; SameSite=Lax");
    expect([sharedDomain("mail.example.com"), sharedDomain("localhost"), sharedDomain("127.0.0.1")]).toEqual(["example.com", "", ""]);
  });
});
