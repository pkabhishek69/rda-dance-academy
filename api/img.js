import { getAny, send } from "./_lib.js";

export default async function handler(req, res) {
  try {
    const p = new URL(req.url, "http://x").searchParams.get("p") || "";
    if (!/^media\/[a-z0-9._-]+$/i.test(p)) return send(res, 400, "Bad path");
    const r = await getAny(p);
    if (!r || r.statusCode !== 200 || !r.stream) return send(res, 404, "Not found");
    const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
    send(res, 200, buf, {
      "Content-Type": r.blob?.contentType || r.contentType || "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
  } catch (e) {
    if (/not ?found|404/i.test(String(e?.message || e))) return send(res, 404, "Not found");
    console.error(e);
    send(res, 500, "Error");
  }
}
