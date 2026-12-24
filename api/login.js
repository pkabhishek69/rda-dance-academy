import { checkAuth, send } from "./_lib.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  if (!checkAuth(req, res)) return;
  send(res, 200, { ok: true });
}
