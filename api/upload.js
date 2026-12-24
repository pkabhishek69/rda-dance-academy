import { checkAuth, readBody, withAccess, put, send } from "./_lib.js";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return send(res, 405, { error: "POST only" });
    if (!checkAuth(req, res)) return;
    const { name = "photo", type = "image/jpeg", data } = await readBody(req);
    if (!TYPES[type]) return send(res, 400, { error: "Only JPG, PNG or WebP images." });
    if (!data || typeof data !== "string") return send(res, 400, { error: "No image data." });
    const buf = Buffer.from(data, "base64");
    if (buf.length > 4 * 1024 * 1024) return send(res, 413, { error: "Image too large (max 4 MB after compression)." });
    const safe = String(name).toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";
    const pathname = `media/${safe}.${TYPES[type]}`;
    const blob = await withAccess((access) => put(pathname, buf, { access, addRandomSuffix: true, contentType: type, cacheControlMaxAge: 31536000 }));
    // Served through /api/img so it works with public and private stores alike.
    send(res, 200, { url: `/api/img?p=${encodeURIComponent(blob.pathname)}`, pathname: blob.pathname });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: String(e?.message || e) });
  }
}
