import { checkAuth, readBody, withAccess, del, send } from "./_lib.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return send(res, 405, { error: "POST only" });
    if (!checkAuth(req, res)) return;
    const { pathnames = [] } = await readBody(req);
    const ok = (Array.isArray(pathnames) ? pathnames : []).filter((p) => /^media\/[a-z0-9._-]+$/i.test(p));
    if (ok.length) await withAccess(() => del(ok));
    send(res, 200, { deleted: ok.length });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: String(e?.message || e) });
  }
}
