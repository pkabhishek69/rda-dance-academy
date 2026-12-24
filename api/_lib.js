// Shared helpers for the admin API. Files starting with "_" are not exposed as routes by Vercel.
import { timingSafeEqual } from "node:crypto";
import { put, get, del, list } from "@vercel/blob";

export const CONTENT_PATH = "site/content.json";

// Works with both public and private Blob stores: we try the configured access first, then the other.
const ORDER = process.env.BLOB_ACCESS === "private" ? ["private", "public"] : ["public", "private"];
let known = null;
export async function withAccess(fn) {
  const tries = known ? [known] : ORDER;
  let last;
  for (const access of tries) {
    try { const r = await fn(access); known = access; return r; }
    catch (e) { last = e; if (!/access|private|public/i.test(String(e?.message || e))) throw e; }
  }
  throw last;
}

export function send(res, code, body, headers = {}) {
  res.statusCode = code;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  if (body === undefined) return res.end();
  if (typeof body === "string" || Buffer.isBuffer(body)) return res.end(body);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

export function checkAuth(req, res) {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass) { send(res, 500, { error: "ADMIN_PASSWORD is not set in Vercel environment variables." }); return false; }
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) { send(res, 500, { error: "No Blob store connected to this project (BLOB_READ_WRITE_TOKEN missing)." }); return false; }
  const got = Buffer.from(String(req.headers["x-admin-key"] || ""));
  const want = Buffer.from(pass);
  if (got.length !== want.length || !timingSafeEqual(got, want)) { send(res, 401, { error: "Wrong password." }); return false; }
  return true;
}

export async function readBody(req) {
  if (req.body !== undefined && req.body !== null && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

// get() returns null when a blob is missing *or* when asked with the wrong access type, so try both.
export async function getAny(pathname, opts = {}) {
  const tries = known ? [known, ...ORDER.filter((a) => a !== known)] : ORDER;
  let last = null;
  for (const access of tries) {
    try { const r = await get(pathname, { ...opts, access }); if (r) { known = access; return r; } }
    catch (e) { last = e; if (!/access|private|public|forbidden|403/i.test(String(e?.message || e))) throw e; }
  }
  if (last && !/not ?found|404/i.test(String(last?.message || last))) console.warn("getAny:", last?.message || last);
  return null;
}

export async function readContent() {
  const r = await getAny(CONTENT_PATH, { useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  const text = await new Response(r.stream).text();
  return JSON.parse(text);
}

export async function writeContent(obj) {
  const body = JSON.stringify(obj);
  return withAccess((access) => put(CONTENT_PATH, body, {
    access, addRandomSuffix: false, allowOverwrite: true,
    contentType: "application/json", cacheControlMaxAge: 60,
  }));
}

export { put, get, del, list };
