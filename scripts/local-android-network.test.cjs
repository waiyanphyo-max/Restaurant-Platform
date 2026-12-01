"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Buffer } = require("node:buffer");
const { Readable, PassThrough } = require("node:stream");
const { checkedPath, checkoutPath, createProbe } = require("./local-android-network.cjs");
const tenant = "11111111-1111-4111-8111-111111111111";
const key = "22222222-2222-4222-8222-222222222222";

function request(port, route, { host = "127.0.0.1:8080", method = "POST", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const pending = http.request({ hostname: "127.0.0.1", port, path: route, method,
      headers: { Host: host, ...headers } }, response => {
      let body = ""; response.on("data", chunk => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }));
      response.on("aborted", () => reject(new Error("response aborted")));
      response.on("error", reject);
    });
    pending.on("error", reject); pending.end(body);
  });
}
function upstream(calls) {
  return (url, options, callback) => {
    calls.push({ url: url.href, ...options });
    const input = new PassThrough(); input.resume();
    input.on("end", () => {
      const reply = Readable.from(['{"orderId":"same-original-order"}']);
      reply.statusCode = 201; reply.headers = { "content-type": "application/json", "cache-control": "no-store" };
      callback(reply);
    });
    return input;
  };
}

test("native fault probe cannot select hosted, provider-admin, normalized traversal or encoded paths", () => {
  for (const value of ["https://hosted.example/api/v1/orders", "http://127.0.0.1:8080/api/v1/orders", "//evil.example/api/v1/orders",
    "/auth/v1/admin/users", "/api/v1/../../actuator/health", "/api/v1/%2e%2e/private", "/api/v1/\\private"]) {
    assert.equal(checkedPath(value), null, value);
  }
  assert.equal(checkedPath("/api/v1/customer/orders?page=0").origin, "http://127.0.0.1:8080");
  assert.throws(() => checkoutPath("unreviewed-tenant"), /UUID/);
});

test("one committed checkout response is lost, original-key retries pass through, and evidence excludes secrets", async t => {
  const calls = []; const { server, evidence } = await createProbe({ restaurantId: tenant, port: 0, requestUpstream: upstream(calls) });
  t.after(() => { server.closeAllConnections(); server.close(); });
  const port = server.address().port; const route = checkoutPath(tenant);
  const headers = { "Idempotency-Key": key, Authorization: "Bearer private-jwt-sentinel", "x-forwarded-host": "not-forwarded.example" };
  await assert.rejects(request(port, route, { headers }), /socket hang up|reset/i);
  assert.equal(evidence.status, "NOT RUN", "A lost response alone does not prove original-key recovery");
  const replay = await request(port, route, { headers });
  assert.equal(replay.status, 201); assert.equal(JSON.parse(replay.body).orderId, "same-original-order");
  assert.equal(evidence.droppedResponses, 1); assert.equal(evidence.checkoutRequests.length, 2);
  assert.equal(evidence.status, "PASS");
  assert.equal(evidence.checkoutRequests[1].responseCompleted, true);
  assert.equal(evidence.checkoutRequests[0].keySha256, evidence.checkoutRequests[1].keySha256);
  assert.equal(calls[0].url, `http://127.0.0.1:8080${route}`);
  assert.equal(calls[0].headers.authorization, "Bearer private-jwt-sentinel");
  assert.equal(calls[0].headers["x-forwarded-host"], undefined);
  assert.equal(server.address().address, "127.0.0.1");
  for (const value of [key, "private-jwt-sentinel", "same-original-order"]) assert.equal(JSON.stringify(evidence).includes(value), false);
});

test("a truncated successful response cannot establish recovery and checkout bytes stay unchanged", async t => {
  const payload = JSON.stringify({ confirmationToken: "private-body-sentinel", items: [{ quantity: 1 }] });
  const received = [];
  let truncated;
  const origin = http.createServer((req, res) => {
    const chunks = []; req.on("data", chunk => chunks.push(chunk));
    req.on("end", () => {
      received.push({ method: req.method, body: Buffer.concat(chunks).toString(), key: req.headers["idempotency-key"] });
      if (received.length === 2) {
        truncated = res;
        res.writeHead(201, { "content-type": "application/json", "content-length": 200 });
        res.flushHeaders(); res.write('{"incomplete":');
      } else { res.writeHead(201, { "content-type": "application/json" }); res.end('{"orderId":"same-order"}'); }
    });
  });
  await new Promise(resolve => origin.listen({ host: "127.0.0.1", port: 0 }, resolve));
  t.after(() => { origin.closeAllConnections(); origin.close(); });
  const { server, evidence } = await createProbe({ restaurantId: tenant, port: 0,
    requestUpstream: (url, options, callback) => http.request({ ...options, hostname: "127.0.0.1", port: origin.address().port,
      path: url.pathname + url.search }, reply => {
      callback(reply);
      // Drop the body only after successful headers have reached the probe.
      if (received.length === 2) globalThis.setImmediate(() => truncated.destroy());
    }) });
  t.after(() => { server.closeAllConnections(); server.close(); });
  const options = { headers: { "Idempotency-Key": key, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) }, body: payload };
  await assert.rejects(request(server.address().port, checkoutPath(tenant), options), /socket hang up|reset|aborted/i);
  await assert.rejects(request(server.address().port, checkoutPath(tenant), options), /socket hang up|reset|aborted/i);
  assert.equal(evidence.status, "NOT RUN");
  assert.equal(evidence.checkoutRequests[1].status, 201);
  assert.notEqual(evidence.checkoutRequests[1].responseCompleted, true);
  assert.equal(evidence.checkoutRequests[1].transportError, true);
  const recovered = await request(server.address().port, checkoutPath(tenant), options);
  assert.equal(recovered.status, 201); assert.equal(evidence.status, "PASS");
  assert.equal(evidence.droppedResponses, 1);
  assert.ok(received.every(row => row.method === "POST" && row.body === payload && row.key === key));
  assert.equal(JSON.stringify(evidence).includes("private-body-sentinel"), false);
});

test("wrong Host and Auth/admin traffic never reaches Spring or consumes the checkout fault", async t => {
  const calls = []; const { server, evidence } = await createProbe({ restaurantId: tenant, port: 0, requestUpstream: upstream(calls) });
  t.after(() => { server.closeAllConnections(); server.close(); });
  const port = server.address().port;
  assert.equal((await request(port, checkoutPath(tenant), { host: "evil.example" })).status, 403);
  assert.equal((await request(port, "/auth/v1/admin/users")).status, 403);
  assert.equal(evidence.droppedResponses, 0); assert.equal(calls.length, 0);
});

test("client reset during a successful response cannot establish recovery or leave an unhandled stream", { timeout: 5000 }, async t => {
  let count = 0, observedAbort;
  const aborted = new Promise(resolve => { observedAbort = resolve; });
  const origin = http.createServer((req, res) => {
    req.resume(); req.on("end", () => {
      count++;
      if (count === 1) { res.writeHead(201); res.end("complete first commit"); }
      else { res.writeHead(201, { "content-length": 200 }); res.write("partial response"); }
    });
  });
  await new Promise(resolve => origin.listen({ host: "127.0.0.1", port: 0 }, resolve));
  t.after(() => { origin.closeAllConnections(); origin.close(); });
  const { server, evidence } = await createProbe({ restaurantId: tenant, port: 0,
    onChange: value => { if (value.checkoutRequests.some(row => row.clientAborted)) observedAbort(); },
    requestUpstream: (url, options, callback) => http.request({ ...options, hostname: "127.0.0.1", port: origin.address().port,
      path: url.pathname }, callback) });
  t.after(() => { server.closeAllConnections(); server.close(); });
  await assert.rejects(request(server.address().port, checkoutPath(tenant), { headers: { "Idempotency-Key": key } }), /socket hang up|reset/i);
  await new Promise((resolve, reject) => {
    const pending = http.request({ hostname: "127.0.0.1", port: server.address().port, path: checkoutPath(tenant), method: "POST",
      headers: { Host: "127.0.0.1:8080", "Idempotency-Key": key } }, response => {
      response.on("error", () => {});
      response.once("data", () => { response.destroy(); resolve(); });
    });
    pending.on("error", reject); pending.end();
  });
  await aborted;
  assert.equal(evidence.checkoutRequests[1].status, 201);
  assert.equal(evidence.checkoutRequests[1].clientAborted, true);
  assert.notEqual(evidence.checkoutRequests[1].responseCompleted, true);
  assert.equal(evidence.status, "NOT RUN");
  assert.equal(evidence.droppedResponses, 1);
});
