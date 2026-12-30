// Local server for FREE CUBA ALLIANCE.
// Run: node local-server.mjs            (picks the first open port from 8090)
//      PORT=9000 node local-server.mjs  (starts looking at 9000)
// Partner form submissions are appended to data/partners.jsonl, which is never served.

import http from "node:http";
import net from "node:net";
import { readFile, appendFile, mkdir, stat } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "partners.jsonl");
const HOST = "127.0.0.1";
const MAX_BODY = 32 * 1024;

const PROGRAMS = {
  "democracy": "Democratic Institutions",
  "economy": "Free Enterprise",
  "rebuild": "Power, Water & Food",
  "health": "Health Care",
  "information": "Open Information",
  "alliance": "One Alliance"
};

const RESOURCES = {
  "funding": "Funding or grants",
  "investment": "Investment capital",
  "legal": "Legal and policy expertise",
  "research": "Research and analysis",
  "business": "Business mentorship",
  "engineering": "Engineering expertise",
  "medical": "Medical expertise",
  "supplies": "Equipment and supplies",
  "logistics": "Logistics and delivery",
  "technology": "Technology",
  "media": "Media and communications",
  "education": "Education and training",
  "volunteers": "Volunteers",
  "network": "Community networks and venues"
};

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const PUBLIC_FILES = new Set(["index.html", "styles.css", "script.js", "config.js"]);

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const pick = (value, allowed) =>
  Array.isArray(value) ? [...new Set(value)].filter((v) => typeof v === "string" && Object.hasOwn(allowed, v)) : [];

function validate(input) {
  const isOrg = input.applicant !== "individual";
  const record = {
    applicant: isOrg ? "organization" : "individual",
    ...(isOrg
      ? {
          organization: text(input.organization, 160),
          orgType: text(input.orgType, 80),
          orgSize: text(input.orgSize, 40),
          website: text(input.website, 200),
          reach: text(input.reach, 60),
          about: text(input.about, 800),
          role: text(input.role, 120),
        }
      : { profession: text(input.profession, 160) }),
    country: text(input.country, 80),
    city: text(input.city, 80),
    programs: pick(input.programs, PROGRAMS),
    resources: pick(input.resources, RESOURCES),
    scale: text(input.scale, 60),
    timeline: text(input.timeline, 60),
    proposal: text(input.proposal, 3000),
    experience: text(input.experience, 1000),
    name: text(input.name, 120),
    email: text(input.email, 200),
    phone: text(input.phone, 40),
    language: text(input.language, 20) || "English",
  };

  const required = ["country", "scale", "timeline", "name", "email"].concat(
    isOrg ? ["organization", "orgType", "orgSize", "reach", "about", "role"] : ["profession"]
  );
  const missing = required.filter((key) => !record[key]);
  if (!record.programs.length) missing.push("programs");
  if (!record.resources.length) missing.push("resources");
  if (record.proposal.length < 40) missing.push("proposal");
  if (record.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)) missing.push("email");
  if (input.consent !== true) missing.push("consent");
  return { record, missing };
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error("too large"), { status: 413 });
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw Object.assign(new Error("bad json"), { status: 400 });
  }
}

async function handlePartner(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}`) return send(res, 403, { error: "Forbidden" });
  if (!(req.headers["content-type"] || "").startsWith("application/json")) {
    return send(res, 415, { error: "Expected JSON" });
  }

  const input = await readJson(req);
  const id = `FCA-${randomBytes(3).toString("hex").toUpperCase()}`;
  if (input.company_fax) return send(res, 201, { id });

  const { record, missing } = validate(input);
  if (missing.length) return send(res, 422, { error: "Missing or invalid fields", fields: missing });

  const entry = {
    id,
    receivedAt: new Date().toISOString(),
    routedTo: record.programs.map((p) => `${PROGRAMS[p]} team`),
    ...record,
    programs: record.programs.map((p) => PROGRAMS[p]),
    resources: record.resources.map((r) => RESOURCES[r]),
    consent: true,
  };
  await mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  await appendFile(DATA_FILE, JSON.stringify(entry) + "\n", { mode: 0o600 });
  console.log(`New partner submission ${id} -> ${entry.routedTo.join(", ")}`);
  send(res, 201, { id });
}

async function handleStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed", "text/plain");
  const rel = pathname === "/" ? "index.html" : pathname.slice(1);
  const allowed = PUBLIC_FILES.has(rel) || /^images\/[\w.-]+$/.test(rel);
  const type = TYPES[path.extname(rel).toLowerCase()];
  if (!allowed || !type) return send(res, 404, "Not found", "text/plain");
  const file = path.join(ROOT, rel);
  try {
    if (!(await stat(file)).isFile()) throw new Error();
    const body = await readFile(file);
    res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": type, "Cache-Control": "no-cache" });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch {
    send(res, 404, "Not found", "text/plain");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const { port } = server.address();
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) {
      return send(res, 403, "Forbidden", "text/plain");
    }
    const { pathname } = new URL(req.url, `http://${req.headers.host}`);
    if (pathname === "/api/health") return send(res, 200, { ok: true, service: "fca-local" });
    if (pathname === "/api/partners") return await handlePartner(req, res);
    await handleStatic(req, res, pathname);
  } catch (err) {
    if (!err.status) console.error(err);
    if (!res.headersSent) send(res, err.status || 500, { error: err.status ? err.message : "Server error" });
  }
});

function inUse(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
  });
}

function tryListen(port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => (err.code === "EADDRINUSE" ? resolve(false) : reject(err));
    server.once("error", onError);
    server.listen(port, HOST, () => { server.off("error", onError); resolve(true); });
  });
}

const start = Number(process.env.PORT) || 8090;
for (let port = start; port < start + 50; port++) {
  if ((await inUse(port, "127.0.0.1")) || (await inUse(port, "::1"))) continue;
  if (await tryListen(port)) {
    console.log(`FREE CUBA ALLIANCE running at http://localhost:${port}`);
    console.log(`Partner submissions are saved to ${DATA_FILE}`);
    break;
  }
}
if (!server.listening) {
  console.error(`No open port found between ${start} and ${start + 49}.`);
  process.exit(1);
}
