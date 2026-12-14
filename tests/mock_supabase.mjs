// Minimal stand-in for the Supabase Storage endpoints Cutline uses. Test-only.
import http from "node:http";

const KEY = "test-service-key";
const store = new Map(); // "bucket/path" -> { body: Buffer, type }
const buckets = new Set();
const log = [];

function authed(req) {
  return req.headers.apikey === KEY && req.headers.authorization === `Bearer ${KEY}`;
}
const read = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });

function sendObject(req, res, obj, download) {
  const total = obj.body.length;
  const h = { "Content-Type": obj.type, "Accept-Ranges": "bytes" };
  if (download) h["Content-Disposition"] = `attachment; filename="${download}"`;
  const m = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (m) {
    const start = parseInt(m[1] || "0"), end = Math.min(m[2] ? parseInt(m[2]) : total - 1, total - 1);
    res.writeHead(206, { ...h, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": end - start + 1 });
    return res.end(obj.body.subarray(start, end + 1));
  }
  res.writeHead(200, { ...h, "Content-Length": total });
  res.end(obj.body);
}

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const p = decodeURIComponent(u.pathname);
  log.push(`${req.method} ${p}`);
  if (p === "/__log") { res.end(JSON.stringify({ log, objects: [...store.keys()], buckets: [...buckets] })); return; }

  // Signed download (no auth header; token required)
  let m = p.match(/^\/storage\/v1\/object\/sign\/(.+)$/);
  if (m && req.method === "GET") {
    if (u.searchParams.get("token") !== "tok") { res.writeHead(400); return res.end("bad token"); }
    const obj = store.get(m[1]);
    if (!obj) { res.writeHead(404); return res.end("not found"); }
    return sendObject(req, res, obj, u.searchParams.get("download"));
  }
  if (!authed(req)) { res.writeHead(401); return res.end(JSON.stringify({ message: "Invalid key" })); }

  if (p === "/storage/v1/bucket" && req.method === "POST") {
    const { id } = JSON.parse(await read(req));
    if (buckets.has(id)) { res.writeHead(400); return res.end(JSON.stringify({ message: "The resource already exists" })); }
    buckets.add(id); res.writeHead(200); return res.end(JSON.stringify({ name: id }));
  }
  if (m && req.method === "POST") {
    if (!store.has(m[1])) { res.writeHead(404); return res.end(JSON.stringify({ message: "Object not found" })); }
    res.end(JSON.stringify({ signedURL: `/object/sign/${m[1]}?token=tok` })); return;
  }
  m = p.match(/^\/storage\/v1\/object\/authenticated\/(.+)$/);
  if (m && req.method === "GET") {
    const obj = store.get(m[1]); if (!obj) { res.writeHead(404); return res.end(); }
    return sendObject(req, res, obj);
  }
  m = p.match(/^\/storage\/v1\/object\/([^/]+)$/);
  if (m && req.method === "DELETE") {
    const { prefixes } = JSON.parse(await read(req));
    for (const k of prefixes) store.delete(`${m[1]}/${k}`);
    return res.end("[]");
  }
  m = p.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/);
  if (m && req.method === "POST") {
    if (!buckets.has(m[1])) { res.writeHead(404); return res.end(JSON.stringify({ message: "Bucket not found" })); }
    store.set(`${m[1]}/${m[2]}`, { body: await read(req), type: req.headers["content-type"] });
    return res.end(JSON.stringify({ Key: `${m[1]}/${m[2]}` }));
  }
  res.writeHead(404); res.end("no route");
}).listen(54321, () => console.log("mock supabase on 54321"));
