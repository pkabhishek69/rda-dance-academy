import { checkAuth, readBody, readContent, writeContent, send } from "./_lib.js";

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return send(res, 204);
      let data = null;
      try { data = await readContent(); } catch (e) { if (!/not ?found|404/i.test(String(e?.message || e))) throw e; }
      if (!data) return send(res, 204);
      return send(res, 200, data, { "Cache-Control": "no-store" });
    }
    if (req.method === "POST") {
      if (!checkAuth(req, res)) return;
      const body = await readBody(req);
      if (!body || typeof body !== "object" || Array.isArray(body)) return send(res, 400, { error: "Content must be an object." });
      body.updatedAt = new Date().toISOString();
      await writeContent(body);
      return send(res, 200, { ok: true, updatedAt: body.updatedAt });
    }
    send(res, 405, { error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: String(e?.message || e) });
  }
}
