"use strict";

// One deliberately lost checkout response from the installed local Customer app.
// Fixed loopback Spring transport only; Auth/TLS, requests and business rules are
// unchanged. Never records bodies, bearer tokens or actual idempotency keys.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { createHash } = require("node:crypto");
const ROOT = path.resolve(__dirname, "..");
const UPSTREAM = "http://127.0.0.1:8080";
const PORT = 58080;

function checkedPath(value) {
  let url;
  try { url = new URL(value, UPSTREAM); } catch { return null; }
  return url.origin === UPSTREAM && value === url.pathname + url.search && url.pathname.startsWith("/api/v1/")
    && !/%|\\/.test(url.pathname) ? url : null;
}
function checkoutPath(restaurantId) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(restaurantId || "")) throw new Error("Exact synthetic restaurant UUID required");
  return `/api/v1/customer/restaurants/${restaurantId}/orders/delivery/checkout`;
}
function createProbe({ restaurantId, port = PORT, requestUpstream = http.request, onChange = () => {} }) {
  const target = checkoutPath(restaurantId);
  const evidence = { acceptanceClass: "INSTALLED_CLIENT_RESPONSE_LOSS_TRANSPORT", status: "NOT RUN", processState: "RUNNING", restaurantId,
    upstream: UPSTREAM, bindAddress: "127.0.0.1", port, droppedResponses: 0, checkoutRequests: [], routes: {},
    privacy: "No bodies, credentials, bearer tokens or actual request keys recorded",
    boundary: "Transport fault observation only; UI receipt, persisted order count and original-key recovery require independent checks" };
  const changed = () => {
    const dropped = evidence.checkoutRequests.find(row => row.responseDiscarded);
    evidence.status = evidence.droppedResponses === 1 && dropped?.keySha256 && evidence.checkoutRequests.some(row =>
      !row.responseDiscarded && row.responseCompleted === true && !row.transportError && !row.responseAborted && !row.clientAborted
      && row.keySha256 === dropped.keySha256 && [200, 201].includes(row.status)) ? "PASS" : "NOT RUN";
    onChange(evidence);
  };
  const server = http.createServer((req, res) => {
    const url = checkedPath(req.url);
    if (!url || req.headers.host !== "127.0.0.1:8080" || Number(req.headers["content-length"] || 0) > 256 * 1024) {
      res.writeHead(403, { "cache-control": "no-store" }); res.end(); return;
    }
    const route = `${req.method} ${url.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, ":id")}`;
    evidence.routes[route] = (evidence.routes[route] || 0) + 1;
    const isCheckout = url.pathname === target && ["POST", "GET"].includes(req.method);
    const key = req.headers["idempotency-key"];
    const row = isCheckout ? { method: req.method, keySha256: typeof key === "string"
      ? createHash("sha256").update(key).digest("hex") : null } : null;
    if (row) evidence.checkoutRequests.push(row);
    const headers = {};
    for (const name of ["authorization", "accept", "content-type", "content-length", "idempotency-key", "accept-language"]) {
      if (req.headers[name]) headers[name] = req.headers[name];
    }
    let upstream, replyStream, upstreamEnded = false;
    const failed = () => {
      if (row?.responseDiscarded) return; // The first deliberate loss is expected.
      if (row) row.transportError = true;
      upstream?.destroy(); replyStream?.destroy();
      if (!res.destroyed) {
        if (!res.headersSent) { res.writeHead(502, { "cache-control": "no-store" }); res.end(); }
        else res.destroy(); // Never turn a truncated success into a complete response.
      }
      changed();
    };
    res.on("finish", () => {
      if (row && upstreamEnded && !row.responseDiscarded && !row.transportError && !row.responseAborted && !row.clientAborted) {
        row.responseCompleted = true;
      }
      changed();
    });
    res.on("close", () => {
      if (res.writableFinished || row?.responseDiscarded) return;
      if (row) row.clientAborted = true;
      upstream?.destroy(); replyStream?.destroy(); changed();
    });
    res.on("error", failed);
    upstream = requestUpstream(url, { method: req.method, headers, timeout: 30000 }, reply => {
      replyStream = reply;
      if (row) row.status = reply.statusCode;
      reply.on("error", failed);
      reply.on("aborted", () => {
        if (row?.responseDiscarded) return;
        if (row) row.responseAborted = true;
        failed();
      });
      if (req.method === "POST" && url.pathname === target && reply.statusCode === 201 && evidence.droppedResponses === 0) {
        // Spring sent its successful headers after committing the transaction.
        // The installed client receives neither headers nor a receipt body.
        evidence.droppedResponses++; row.responseDiscarded = true; changed();
        reply.destroy(); res.destroy(); return;
      }
      const responseHeaders = {};
      for (const name of ["content-type", "cache-control", "pragma", "vary", "www-authenticate"]) {
        if (reply.headers[name]) responseHeaders[name] = reply.headers[name];
      }
      reply.on("end", () => { upstreamEnded = true; changed(); });
      res.writeHead(reply.statusCode, responseHeaders); reply.pipe(res);
    });
    upstream.on("timeout", () => upstream.destroy(new Error("Local upstream timeout")));
    upstream.on("error", failed);
    req.on("aborted", () => { if (row) row.clientAborted = true; upstream.destroy(); replyStream?.destroy(); changed(); });
    req.on("error", failed);
    req.pipe(upstream);
  });
  server.headersTimeout = 10000; server.requestTimeout = 35000; server.maxHeadersCount = 40;
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen({ host: "127.0.0.1", port, exclusive: true }, () => {
      server.removeListener("error", reject); evidence.port = server.address().port;
      resolve({ server, evidence });
    });
  });
}
async function main(directory) {
  const { owner } = require("./local-android.cjs").ownedBuild(directory);
  if (owner.kind !== "customer" || owner.release.apiBaseUrl !== UPSTREAM) throw new Error("Owned local Customer build required");
  await require("./local-stack.cjs").localStatus();
  const record = path.join(ROOT, "docs/qa/uxi-14", `native-response-loss-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  const save = value => fs.writeFileSync(record, JSON.stringify(value, null, 2) + "\n");
  const probe = await createProbe({ restaurantId: owner.release.restaurantId, onChange: save });
  save(probe.evidence);
  console.log(JSON.stringify({ status: "RUNNING", bindAddress: "127.0.0.1", port: PORT, evidenceFile: record,
    next: "Reverse only the authorized device's tcp:8080 to host tcp:58080 for this checkout, then restore tcp:8080 to tcp:8080" }));
  const stop = () => {
    probe.evidence.processState = "STOPPED"; probe.evidence.stoppedAt = new Date().toISOString(); save(probe.evidence);
    probe.server.close(() => process.exit(0));
  };
  process.once("SIGINT", stop); process.once("SIGTERM", stop);
}
module.exports = { checkedPath, checkoutPath, createProbe };
if (require.main === module) {
  if (process.argv.length !== 3) { console.error("Use local-android-network.cjs <owned Customer build directory>"); process.exitCode = 1; }
  else main(process.argv[2]).catch(() => { console.error("Local native response-loss probe blocked; credentials withheld"); process.exitCode = 1; });
}
