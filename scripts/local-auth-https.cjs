"use strict";

// A loopback-only TLS facade for the existing owned Supabase Auth service.
// No certificate is installed into Windows/Android user or system trust stores.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const https = require("node:https");
const { Buffer } = require("node:buffer");
const { fetch } = globalThis;
const { spawnSync } = require("node:child_process");
const { createHash, randomUUID, X509Certificate } = require("node:crypto");
const { createSecureContext } = require("node:tls");
const { LOCAL_AUTH_ORIGIN } = require("../configs/restaurants/local-auth-https.cjs");
const ROOT = path.resolve(__dirname, "..");
const DIRECTORY = path.join(ROOT, ".local-integration/auth-https");
const UPSTREAM = "http://127.0.0.1:54321";
const PURPOSE = "UXI-14 loopback development Auth HTTPS";
const PORT = 54431;
const PUBLIC_ROUTES = new Map([
  ["/auth/v1/token", ["POST"]], ["/auth/v1/user", ["GET", "PUT"]],
  ["/auth/v1/logout", ["POST"]], ["/auth/v1/settings", ["GET"]],
  ["/auth/v1/signup", ["POST"]], ["/auth/v1/recover", ["POST"]],
  ["/auth/v1/verify", ["POST"]], ["/auth/v1/resend", ["POST"]], ["/auth/v1/otp", ["POST"]]
]);

function opensslBinary() {
  if (process.env.OPENSSL_CMD) return process.env.OPENSSL_CMD;
  const git = "C:/Program Files/Git/usr/bin/openssl.exe";
  return process.platform === "win32" && fs.existsSync(git) ? git : "openssl";
}
function openssl(args, cwd) {
  const result = spawnSync(opensslBinary(), args, { cwd, windowsHide: true, encoding: "utf8", timeout: 30000 });
  if (result.error || result.status !== 0) throw new Error("Existing OpenSSL failed; private output withheld. Set OPENSSL_CMD to an authorized existing executable.");
}
function readMaterial(directory = DIRECTORY) {
  if (fs.realpathSync(directory) !== directory) throw new Error("Local Auth certificate directory cannot be a link");
  const files = ["ca.crt", "ca.key", "server.crt", "server.key", "owner.json"];
  for (const name of files) {
    const file = path.join(directory, name);
    if (!fs.lstatSync(file).isFile() || fs.realpathSync(file) !== file) throw new Error("Local Auth certificate material must be regular owned files");
  }
  const owner = JSON.parse(fs.readFileSync(path.join(directory, "owner.json"), "utf8"));
  if (owner.purpose !== PURPOSE || owner.origin !== LOCAL_AUTH_ORIGIN || owner.root !== ROOT) throw new Error("Local Auth certificate ownership mismatch");
  const ca = fs.readFileSync(path.join(directory, "ca.crt"));
  const cert = fs.readFileSync(path.join(directory, "server.crt"));
  const key = fs.readFileSync(path.join(directory, "server.key"));
  const authority = new X509Certificate(ca);
  const leaf = new X509Certificate(cert);
  if (!authority.ca || !authority.verify(authority.publicKey) || leaf.ca || !leaf.checkIssued(authority) ||
      !leaf.verify(authority.publicKey) || leaf.subjectAltName !== "IP Address:127.0.0.1" ||
      !leaf.checkIP("127.0.0.1") || !authority.subject.includes("CN=UXI14 Local Auth Development CA") ||
      Date.parse(authority.validFrom) > Date.now() || Date.parse(leaf.validFrom) > Date.now() ||
      Date.parse(authority.validTo) <= Date.now() || Date.parse(leaf.validTo) <= Date.now() ||
      Date.parse(authority.validTo) - Date.parse(authority.validFrom) > 15 * 86400000 ||
      Date.parse(leaf.validTo) - Date.parse(leaf.validFrom) > 8 * 86400000) {
    throw new Error("Local Auth certificates expired or have invalid issuer/loopback scope; no automatic replacement performed");
  }
  createSecureContext({ cert, key, minVersion: "TLSv1.2" });
  return { ca, cert, key, caSha256: createHash("sha256").update(ca).digest("hex"), expiresAt: leaf.validTo };
}
function prepareCertificates(directory = DIRECTORY) {
  let initialOwner = false;
  if (fs.existsSync(directory)) {
    // An unavailable executable can leave only our marker. Resume that exact
    // state without replacing any certificate or key that already exists.
    const names = fs.readdirSync(directory);
    if (names.length !== 1 || names[0] !== "owner.json") return readMaterial(directory);
    const owner = JSON.parse(fs.readFileSync(path.join(directory, "owner.json"), "utf8"));
    if (owner.purpose !== PURPOSE || owner.root !== ROOT || owner.origin !== LOCAL_AUTH_ORIGIN ||
        fs.realpathSync(directory) !== directory) throw new Error("Incomplete local Auth certificate directory is not owned");
    initialOwner = true;
  }
  // Caller verifies the existing local-stack ownership before this operation.
  if (!initialOwner) fs.mkdirSync(directory, { mode: 0o700 });
  const write = (name, contents) => fs.writeFileSync(path.join(directory, name), contents, { mode: 0o600, flag: "wx" });
  if (!initialOwner) write("owner.json", JSON.stringify({ purpose: PURPOSE, root: ROOT, origin: LOCAL_AUTH_ORIGIN }, null, 2));
  try {
    openssl(["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "14", "-keyout", "ca.key", "-out", "ca.crt",
      "-subj", "/CN=UXI14 Local Auth Development CA", "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
      "-addext", "keyUsage=critical,keyCertSign,cRLSign"], directory);
    openssl(["req", "-newkey", "rsa:2048", "-nodes", "-sha256", "-keyout", "server.key", "-out", "server.csr",
      "-subj", "/CN=127.0.0.1"], directory);
    write("server.ext", "basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:127.0.0.1\n");
    openssl(["x509", "-req", "-in", "server.csr", "-CA", "ca.crt", "-CAkey", "ca.key", "-CAcreateserial", "-out", "server.crt",
      "-days", "7", "-sha256", "-extfile", "server.ext"], directory);
    for (const name of ["ca.key", "server.key"]) fs.chmodSync(path.join(directory, name), 0o600);
    return readMaterial(directory);
  } catch (error) {
    throw new Error(`Local Auth certificate preparation failed; preserve/inspect the incomplete owned directory before retrying. ${error.message}`);
  }
}
function checkedRequest(req, publishableKey) {
  let url;
  try { url = new URL(req.url, LOCAL_AUTH_ORIGIN); } catch { return false; }
  // Reject absolute-form/proxy requests, encodings and unreviewed redirects.
  if (url.origin !== LOCAL_AUTH_ORIGIN || req.url !== `${url.pathname}${url.search}` ||
      /%|\\/.test(url.pathname) || !PUBLIC_ROUTES.get(url.pathname)?.includes(req.method) ||
      req.headers.apikey !== publishableKey || (req.headers.origin && req.headers.origin !== LOCAL_AUTH_ORIGIN)) return false;
  const allowedQuery = url.pathname === "/auth/v1/token" ? ["grant_type"] : url.pathname === "/auth/v1/logout" ? ["scope"] : [];
  for (const name of url.searchParams.keys()) if (!allowedQuery.includes(name) || url.searchParams.getAll(name).length !== 1) return false;
  return (!url.searchParams.has("grant_type") || ["password", "refresh_token"].includes(url.searchParams.get("grant_type"))) &&
    (!url.searchParams.has("scope") || url.searchParams.get("scope") === "local");
}
function createAuthProxy(material, publishableKey, { port = PORT, requestUpstream = http.request } = {}) {
  if (!/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(publishableKey)) throw new Error("Local HTTPS Auth requires the real public publishable key");
  const server = https.createServer({ cert: material.cert, key: material.key, minVersion: "TLSv1.2" }, (req, res) => {
    if (req.headers.host !== `127.0.0.1:${server.address().port}` || !checkedRequest(req, publishableKey)) {
      res.writeHead(403, { "cache-control": "no-store" }); res.end(); return;
    }
    const headers = {};
    for (const name of ["apikey", "authorization", "content-type", "content-length", "x-client-info", "x-supabase-api-version"]) {
      if (req.headers[name]) headers[name] = req.headers[name];
    }
    // No caller-controlled upstream URL, host, forwarding header or service key.
    const upstream = requestUpstream(new URL(req.url, UPSTREAM), { method: req.method, headers, timeout: 15000 }, (reply) => {
      const responseHeaders = { "cache-control": "no-store", "content-type": reply.headers["content-type"] ?? "application/json" };
      res.writeHead(reply.statusCode, responseHeaders); reply.pipe(res);
    });
    upstream.on("timeout", () => upstream.destroy());
    upstream.on("error", () => { if (!res.headersSent) res.writeHead(502, { "cache-control": "no-store" }); res.end(); });
    req.on("aborted", () => upstream.destroy());
    req.pipe(upstream);
  });
  server.requestTimeout = 20000;
  server.headersTimeout = 10000;
  server.maxHeadersCount = 40;
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen({ host: "127.0.0.1", port, exclusive: true }, () => {
      server.removeListener("error", reject); resolve(server);
    });
  });
}
function tlsRequest(url, { ca, method = "GET", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const request = https.request(url, { ca, method, headers, minVersion: "TLSv1.2", timeout: 15000 }, (response) => {
      const chunks = [];
      response.on("data", chunk => chunks.push(chunk));
      response.on("end", () => resolve(new globalThis.Response([204, 205, 304].includes(response.statusCode) ? null : Buffer.concat(chunks), { status: response.statusCode, headers: response.headers })));
      response.on("error", reject);
    });
    request.on("error", reject);
    request.on("timeout", () => request.destroy(new Error("Local TLS request timed out")));
    request.end(body);
  });
}
async function verifySessions(status, material) {
  const { createClient } = require("@supabase/supabase-js");
  const checks = [];
  const email = `uxi14-https-${randomUUID()}@example.test`;
  const password = `Local-${randomUUID()}-A1!`;
  const privileged = { apikey: status.SERVICE_ROLE_KEY ?? status.SECRET_KEY,
    Authorization: `Bearer ${status.SERVICE_ROLE_KEY ?? status.SECRET_KEY}`, "Content-Type": "application/json" };
  const created = await fetch(`${UPSTREAM}/auth/v1/admin/users`, { method: "POST", headers: privileged,
    body: JSON.stringify({ email, password, email_confirm: true }), signal: globalThis.AbortSignal.timeout(15000) });
  if (!created.ok) throw new Error("Local synthetic HTTPS Auth identity creation failed (provider details withheld)");
  const user = await created.json();
  if (!/^[a-f0-9-]{36}$/.test(user.id) || user.email !== email) throw new Error("Local synthetic Auth identity mismatch");
  const memory = new Map();
  const storage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) };
  const client = () => createClient(LOCAL_AUTH_ORIGIN, status.PUBLISHABLE_KEY, {
    global: { fetch: (url, options) => tlsRequest(url, { ...options, ca: material.ca }) },
    auth: { storage, storageKey: "uxi14-local-tls-session", persistSession: true, autoRefreshToken: false, detectSessionInUrl: false }
  });
  let first, restored, evidence, failure;
  try {
    await tlsRequest(`${LOCAL_AUTH_ORIGIN}/auth/v1/settings`, { headers: { apikey: status.PUBLISHABLE_KEY } }).then(
      () => { throw new Error("Local private CA unexpectedly trusted by default"); }, error => {
        if (!["UNABLE_TO_VERIFY_LEAF_SIGNATURE", "SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY"].includes(error.code)) throw error;
        checks.push({ name: "untrusted-ca-rejected", status: "PASS" });
      });
    first = client();
    const login = await first.auth.signInWithPassword({ email, password });
    if (login.error || login.data.user?.id !== user.id) throw new Error("TLS-validated public password sign-in failed");
    const issuer = JSON.parse(Buffer.from(login.data.session.access_token.split(".")[1], "base64url").toString()).iss;
    if (issuer !== `${UPSTREAM}/auth/v1`) throw new Error("Original Supabase JWT issuer changed");
    checks.push({ name: "validated-local-tls-password-sign-in-original-issuer", status: "PASS" });
    restored = client();
    const session = await restored.auth.getSession();
    const identity = await restored.auth.getUser();
    if (session.error || identity.error || session.data.session?.user.id !== user.id || identity.data.user?.id !== user.id) throw new Error("TLS Auth persisted-session client restoration failed");
    checks.push({ name: "sdk-session-restoration-and-server-user-validation", status: "PASS" });
    const refresh = await restored.auth.refreshSession();
    if (refresh.error || refresh.data.user?.id !== user.id) throw new Error("TLS Auth refresh failed");
    checks.push({ name: "sdk-session-refresh", status: "PASS" });
    const logout = await restored.auth.signOut({ scope: "local" });
    if (logout.error || (await restored.auth.getSession()).data.session || memory.size) throw new Error("TLS Auth sign-out failed");
    checks.push({ name: "sdk-local-sign-out-clears-session", status: "PASS" });
    evidence = { status: "PASS", checks, boundary: "Real local TLS/Supabase SDK transport and in-memory persistence; Android SecureStore/device restoration remains separate" };
  } catch (error) { failure = error; }
  first?.auth.stopAutoRefresh(); restored?.auth.stopAutoRefresh();
  const removed = await fetch(`${UPSTREAM}/auth/v1/admin/users/${user.id}`, { method: "DELETE", headers: privileged, signal: globalThis.AbortSignal.timeout(15000) });
  if (!removed.ok) throw new Error("Task-created synthetic Auth identity cleanup failed");
  if (failure) throw failure;
  return evidence;
}
async function main() {
  const mode = process.argv[2];
  if (!(["prepare", "start", "check"].includes(mode)) || process.argv.length !== 3) throw new Error("Use local-auth-https.cjs prepare | start | check");
  const stack = require("./local-stack.cjs");
  stack.assertOwned();
  const material = mode === "prepare" ? prepareCertificates() : readMaterial();
  const publicEvidence = { origin: LOCAL_AUTH_ORIGIN, upstream: `${UPSTREAM}/auth/v1`, bindAddress: "127.0.0.1", caSha256: material.caSha256,
    certificateExpiresAt: material.expiresAt, trust: "Only exact loopback Android debug resource; no system trust-store changes" };
  if (mode === "prepare") { console.log(JSON.stringify({ status: "PASS", ...publicEvidence }, null, 2)); return; }
  const status = await stack.localStatus();
  const server = await createAuthProxy(material, status.PUBLISHABLE_KEY);
  if (mode === "check") {
    try { console.log(JSON.stringify({ ...publicEvidence, ...await verifySessions(status, material) }, null, 2)); }
    finally { await new Promise(resolve => server.close(resolve)); }
  } else {
    console.log(JSON.stringify({ status: "RUNNING", ...publicEvidence }, null, 2));
    const stop = () => server.close(() => process.exit(0));
    process.once("SIGINT", stop); process.once("SIGTERM", stop);
  }
}

module.exports = { prepareCertificates, readMaterial, createAuthProxy, checkedRequest, tlsRequest, verifySessions };
if (require.main === module) main().catch(() => { console.error("Local HTTPS Auth failed; credentials withheld. Inspect owned local certificates, CLI services and loopback port without changing machine trust."); process.exitCode = 1; });
