"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { PassThrough, Readable } = require("node:stream");
const test = require("node:test");
const { prepareCertificates, readMaterial, checkedRequest, createAuthProxy, tlsRequest } = require("./local-auth-https.cjs");
const { localAuthHttpsInputs, LOCAL_AUTH_ORIGIN } = require("../configs/restaurants/local-auth-https.cjs");
const { networkSecurityXml } = require("../configs/restaurants/with-network-security.cjs");
const publicKey = "sb_publishable_localfixture123456";
const validEnv = { MOBILE_ENV: "development", NODE_ENV: "development", EXPO_NO_DOTENV: "1", MOBILE_LOCAL_AUTH_HTTPS: "true",
  MOBILE_LOCAL_AUTH_CA_SHA256: "a".repeat(64), EXPO_PUBLIC_SUPABASE_URL: LOCAL_AUTH_ORIGIN };

test("local CA input is explicit development-only and rejects origin/release/EAS substitutions", () => {
  assert.equal(localAuthHttpsInputs({}, "production"), null);
  for (const environment of ["staging", "production"]) assert.throws(() => localAuthHttpsInputs(validEnv, environment), /development/);
  for (const change of [
    { NODE_ENV: "production" }, { EXPO_NO_DOTENV: "0" }, { MOBILE_LOCAL_AUTH_HTTPS: "false" },
    { EAS_BUILD: "true" }, { EAS_BUILD_PROFILE: "development" }, { MOBILE_EXPECTED_FINGERPRINT: "sha256:fixture" },
    { EAS_BUILD_GIT_COMMIT_HASH: "a".repeat(40) }, { EXPO_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54431" },
    { EXPO_PUBLIC_SUPABASE_URL: "https://10.0.2.2:54431" }, { EXPO_PUBLIC_SUPABASE_URL: "https://auth.example.org" },
    { EXPO_PUBLIC_SUPABASE_URL: `${LOCAL_AUTH_ORIGIN}/` }, { MOBILE_LOCAL_AUTH_CA_SHA256: "" }
  ]) assert.throws(() => localAuthHttpsInputs({ ...validEnv, ...change }, "development"), /development|exact loopback/);
});

test("Auth proxy only accepts reviewed public routes, publishable key and SDK queries", () => {
  const request = (url, method = "POST", headers = {}) => ({ url, method, headers: { apikey: publicKey, ...headers } });
  assert.equal(checkedRequest(request("/auth/v1/token?grant_type=password"), publicKey), true);
  assert.equal(checkedRequest(request("/auth/v1/token?grant_type=refresh_token"), publicKey), true);
  assert.equal(checkedRequest(request("/auth/v1/logout?scope=local"), publicKey), true);
  assert.equal(checkedRequest(request("/auth/v1/user", "GET"), publicKey), true);
  for (const url of ["/rest/v1/orders", "/auth/v1/admin/users", "/auth/v1/invite", "/auth/v1/../admin/users",
    "/auth/v1/%75ser", "https://evil.example/auth/v1/token", "//evil.example/auth/v1/token",
    "/auth/v1/token?grant_type=client_credentials", "/auth/v1/token?grant_type=password&grant_type=password",
    "/auth/v1/logout?scope=global", "/auth/v1/signup?redirect_to=https://evil.example"]) {
    assert.equal(checkedRequest(request(url), publicKey), false, url);
  }
  assert.equal(checkedRequest(request("/auth/v1/user", "DELETE"), publicKey), false);
  assert.equal(checkedRequest(request("/auth/v1/user", "GET", { apikey: "sb_secret_notallowed" }), publicKey), false);
  assert.equal(checkedRequest(request("/auth/v1/user", "GET", { origin: "https://evil.example" }), publicKey), false);
});

test("Android main policy has no added CA and debug trust is limited to exact loopback domain", () => {
  const main = networkSecurityXml(["localhost", "127.0.0.1", "10.0.2.2"]);
  assert.doesNotMatch(main, /trust-anchors|certificates|debug-overrides|uxi14_auth_ca/);
  const debug = networkSecurityXml(["localhost", "127.0.0.1", "10.0.2.2"], { origin: LOCAL_AUTH_ORIGIN, host: "127.0.0.1" });
  assert.match(debug, /<domain-config cleartextTrafficPermitted="true">\n {4}<domain includeSubdomains="false">127\.0\.0\.1<\/domain>\n {4}<trust-anchors>\n {6}<certificates src="@raw\/uxi14_auth_ca"/);
  assert.equal((debug.match(/>127\.0\.0\.1<\/domain>/g) ?? []).length, 1);
  assert.doesNotMatch(debug, /src="user"|debug-overrides|includeSubdomains="true"/);
  assert.throws(() => networkSecurityXml([], { origin: "https://evil.example", host: "evil.example" }), /exact local/);
});

const binary = process.env.OPENSSL_CMD || (process.platform === "win32" ? "C:/Program Files/Git/usr/bin/openssl.exe" : "openssl");
const available = spawnSync(binary, ["version"], { windowsHide: true, encoding: "utf8", timeout: 10000 }).status === 0;
test("generated local certificates validate TLS, reject foreign hosts/CA changes, and proxy only fixed Auth upstream", { skip: !available && "Existing OpenSSL executable is unavailable; no installation or trust-store change attempted" }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "uxi14-auth-https-"));
  const directory = path.join(root, ".local-integration/auth-https");
  fs.mkdirSync(path.dirname(directory));
  let server;
  try {
    const material = prepareCertificates(directory);
    assert.equal(readMaterial(directory).caSha256, material.caSha256);
    assert.equal(prepareCertificates(directory).caSha256, material.caSha256, "reuse must preserve certificate identity");
    const reviewed = { ...validEnv, MOBILE_LOCAL_AUTH_CA_SHA256: material.caSha256 };
    const local = localAuthHttpsInputs(reviewed, "development", root);
    assert.equal(local.host, "127.0.0.1");
    assert.throws(() => localAuthHttpsInputs(validEnv, "development", root), /changed/);
    const forwarded = [];
    server = await createAuthProxy(material, publicKey, { port: 0, requestUpstream: (url, options, callback) => {
      forwarded.push({ url: url.href, ...options });
      const input = new PassThrough();
      input.on("end", () => {
        const response = Readable.from(["{\"local\":true}"]);
        response.headers = { "content-type": "application/json", "set-cookie": "private-provider-cookie" };
        response.statusCode = 200; callback(response);
      });
      input.resume(); return input;
    } });
    assert.equal(server.address().address, "127.0.0.1");
    const origin = `https://127.0.0.1:${server.address().port}`;
    await assert.rejects(tlsRequest(`${origin}/auth/v1/settings`, { headers: { apikey: publicKey } }), /certificate|issuer/i);
    const response = await tlsRequest(`${origin}/auth/v1/token?grant_type=password`, { ca: material.ca, method: "POST", headers: {
      apikey: publicKey, "content-type": "application/json", "x-forwarded-host": "evil.example"
    }, body: "{}" });
    assert.equal(response.status, 200); assert.deepEqual(await response.json(), { local: true });
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("set-cookie"), null);
    assert.equal(forwarded[0].url, "http://127.0.0.1:54321/auth/v1/token?grant_type=password");
    assert.equal(forwarded[0].headers["x-forwarded-host"], undefined);
    for (const route of ["/auth/v1/admin/users", "/rest/v1/orders"]) {
      assert.equal((await tlsRequest(`${origin}${route}`, { ca: material.ca, headers: { apikey: publicKey } })).status, 403);
    }
    assert.equal(forwarded.length, 1);
    await assert.rejects(tlsRequest(`${origin}/auth/v1/settings`, { ca: material.ca, headers: { apikey: publicKey, Host: "evil.example" } }), /Hostname\/IP does not match/);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});
