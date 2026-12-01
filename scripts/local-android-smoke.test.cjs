"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { checkedSerial, foregroundPackage, requireForeground, developmentLaunchArguments, adbFailureMessage, redact, ownedNodes, nodeCenter, checkedAccount, emptySignInField, checkedFormValue, formField, keyboardVisible, setField, scrollGesture, scroll, tapLabel, capture, main } = require("./local-android-smoke.cjs");
const applicationId = "dev.restaurantplatform.local.t123456781234423482341234567890ab.operations.dev";
const ownNode = (overrides = {}) => ({ $: { package: applicationId, text: "Orders", "content-desc": "Orders", class: "android.widget.Button",
  enabled: "true", clickable: "true", bounds: "[10,20][110,80]", ...overrides } });

test("palette input permits only a canonical escaped hash color, never shell comments or trailing commands", () => {
  assert.equal(checkedFormValue("#A51D22"), "\\#A51D22");
  assert.equal(checkedFormValue("#234d3c"), "\\#234d3c");
  for (const value of ["# comment", "#A51D22; command", "#A51D22\ncommand", "#123", "#A51D22 extra", "\\#A51D22"]) {
    assert.throws(() => checkedFormValue(value), /bounded synthetic ASCII/);
  }
});

test("native smoke requires exact serial and both resumed activity/current focus for its package", () => {
  assert.equal(checkedSerial("authorized-fixture:5555"), "authorized-fixture:5555");
  for (const invalid of ["", "--all", "serial; rm", "$(command)", "serial\nother"]) assert.throws(() => checkedSerial(invalid), /exact authorized/);
  const activity = `topResumedActivity=ActivityRecord{ff u0 ${applicationId}/.MainActivity t1}`;
  const focus = `mCurrentFocus=Window{ff u0 ${applicationId}/.MainActivity}`;
  assert.equal(foregroundPackage(activity, focus), applicationId);
  assert.equal(foregroundPackage(`  mResumedActivity: ActivityRecord{ff u0 ${applicationId}/.MainActivity t1}`, focus), applicationId);
  for (const [a, w] of [[activity, "mCurrentFocus=null"], [activity, "mCurrentFocus=Window{ff u0 private.other/.Mail}"],
    [activity + "\ntopResumedActivity=ActivityRecord{ff u0 private.other/.Mail t2}", focus], ["", focus]]) {
    assert.throws(() => foregroundPackage(a, w), /sole resumed and focused/);
  }
});

test("foreground diagnostics use Android displays focus and never accept resumed-only fallback", async () => {
  const calls = [];
  const run = async args => {
    calls.push(args);
    return args[2] === "activity" ? `topResumedActivity=ActivityRecord{ff u0 ${applicationId}/.MainActivity t1}` : `mCurrentFocus=Window{ff u0 ${applicationId}/.MainActivity}`;
  };
  await requireForeground(run, applicationId);
  assert.deepEqual(calls[1], ["shell", "dumpsys", "window", "displays"]);
  await assert.rejects(() => requireForeground(async args => args[2] === "activity" ? `topResumedActivity=ActivityRecord{ff u0 ${applicationId}/.MainActivity t1}` : "", applicationId), /sole resumed and focused/);
});

test("debug launch binds the exact owned component/scheme to loopback Metro only", () => {
  const release = { applicationId, appKind: "operations", environment: "development", fixture: true, scheme: "rp-fixture-a-operations-development",
    restaurantId: "12345678-1234-4234-8234-1234567890ab", restaurantSlug: "fixture-a" };
  assert.deepEqual(developmentLaunchArguments(release), ["shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d",
    "rp-fixture-a-operations-development://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081", "-n", `${applicationId}/.MainActivity`]);
  const customer = { ...release, appKind: "customer", applicationId: applicationId.replace(".operations.", ".customer."), scheme: "rp-fixture-a-customer-development" };
  assert.match(developmentLaunchArguments(customer)[7], /127\.0\.0\.1%3A8082$/);
  for (const origin of ["http://localhost:8081", "http://192.168.1.2:8081", "https://public.example", "http://127.0.0.1:8081/extra"]) {
    assert.throws(() => developmentLaunchArguments(release, origin), /fixed loopback/);
  }
  for (const change of [{ applicationId: "real.restaurant.app" }, { environment: "production" }, { fixture: false },
    { scheme: "rp-other-customer-development" }, { scheme: "rp-x;bad-operations-development" }]) {
    assert.throws(() => developmentLaunchArguments({ ...release, ...change }), /exact owned/);
  }
});

test("device input permission failures are actionable without exposing stderr credentials", () => {
  assert.match(adbFailureMessage("java.lang.SecurityException: INJECT_EVENTS permission required"), /operator review/);
  const privateDetail = "private diagnostic password=do-not-print";
  assert.equal(adbFailureMessage(privateDetail), "Owned Android diagnostic command failed");
  assert.ok(!adbFailureMessage("INJECT_EVENTS " + privateDetail).includes(privateDetail));
});

test("sign-in accepts only empty fields and source-defined Android hint text", () => {
  const tree = text => ({ hierarchy: { node: [ownNode({ class: "android.widget.EditText", "content-desc": "Email address", text })] } });
  for (const hint of ["", "Email address", "you@example.com"]) assert.equal(emptySignInField(tree(hint), "Email address").$.text, hint);
  for (const existing of ["customer@example.test", "real@example.org", "partial input"]) {
    assert.throws(() => emptySignInField(tree(existing), "Email address"), /empty labelled/);
  }
  const duplicate = tree(""); duplicate.hierarchy.node.push(ownNode({ class: "android.widget.EditText", "content-desc": "Email address", text: "" }));
  assert.throws(() => emptySignInField(duplicate, "Email address"), /empty labelled/);
});

test("retained XML and log diagnostics exclude other app nodes and credential-bearing lines", () => {
  const raw = [{ $: { package: "com.android.systemui", text: "private notification" }, node: [ownNode()] },
    { $: { package: "private.mail", text: "private email" } }];
  assert.deepEqual(ownedNodes(raw, applicationId), [ownNode()]);
  const sanitized = redact("owner@example.test\nBearer abc-private\npassword=secret-value\neyJabc.def.ghi\nsb_secret_private\nsb_publishable_public\nnetwork request failed");
  for (const value of ["owner@example.test", "abc-private", "secret-value", "eyJabc.def.ghi", "sb_secret_private", "sb_publishable_public"]) assert.ok(!sanitized.includes(value));
  assert.match(sanitized, /network request failed/);
});

test("synthetic sign-in fixtures reject real email, unreviewed tenants, cross-tenant Owner and unsafe shell characters", () => {
  const a = "12345678-1234-4234-8234-1234567890ab"; const b = "12345678-1234-4234-8234-1234567890ac";
  const fixture = { schemaVersion: 1, purpose: "UXI-14 disposable local device acceptance", tenants: [{ id: a }, { id: b }], accounts: {
    ownerA: { id: a, email: "synthetic-owner@example.test", password: "Local-fixture-123!" },
    ownerB: { id: b, email: "synthetic-owner-b@example.test", password: "Local-fixture-123!" }
  } };
  assert.equal(checkedAccount(fixture, a, "ownerA").email, fixture.accounts.ownerA.email);
  assert.throws(() => checkedAccount(fixture, a, "ownerB"), /other fixture tenant/);
  assert.throws(() => checkedAccount(fixture, "other", "ownerA"), /do not match/);
  for (const change of [{ email: "real@gmail.com" }, { password: "unsafe-$(command)" }, { password: "unsafe'quote-value" }]) {
    const modified = structuredClone(fixture); Object.assign(modified.accounts.ownerA, change);
    assert.throws(() => checkedAccount(modified, a, "ownerA"), /Only task-created synthetic/);
  }
});

test("exact-label taps prefer a clickable accessibility control and reject ambiguous/unbounded targets", async () => {
  const calls = [];
  const ctx = { tree: async () => ({ hierarchy: { node: [ownNode(), ownNode({ clickable: "false" })] } }),
    foreground: async () => calls.push("foreground"), run: async args => calls.push(args) };
  await tapLabel(ctx, "Orders");
  assert.deepEqual(calls, ["foreground", ["shell", "input", "tap", "60", "50"]]);
  ctx.tree = async () => ({ hierarchy: { node: [ownNode(), ownNode()] } });
  await assert.rejects(() => tapLabel(ctx, "Orders"), /ambiguous/);
  assert.throws(() => nodeCenter(ownNode({ bounds: "[-10,0][0,0]" })), /invalid screen bounds/);
});

test("capture refuses typed password or lost foreground before issuing screenshot commands", async () => {
  const calls = [];
  const ctx = { tree: async () => ({ hierarchy: { node: [ownNode({ class: "android.widget.EditText", password: "true", text: "••••", "content-desc": "Password" })] } }),
    foreground: async () => { throw new Error("foreign foreground"); }, run: async args => calls.push(args) };
  await assert.rejects(() => capture(ctx, "auth"), /Clear or submit password/);
  ctx.tree = async () => ({ hierarchy: { node: [ownNode()] } });
  await assert.rejects(() => capture(ctx, "auth"), /foreign foreground/);
  assert.deepEqual(calls, []);
  await assert.rejects(() => main(["capture", "directory", "serial"]), /Use local-android-smoke/);
});

test("generic synthetic form input rejects credentials and shell metacharacters before mutation", async () => {
  assert.equal(checkedFormValue("Fixture Lane 12, Unit 3"), "Fixture%sLane%s12,%sUnit%s3");
  for (const invalid of ["", "x".repeat(161), "semi;colon", "pipe|command", "percent%s", "$(command)", "back`tick", "quote'value", "quote\"value", "newline\nvalue", "real@example.org", "မြန်မာ"]) {
    assert.throws(() => checkedFormValue(invalid), /synthetic|ASCII/);
  }
  const tree = node => ({ hierarchy: { node: [node] } });
  for (const field of [ownNode({ class: "android.widget.EditText", "content-desc": "Password", text: "" }),
    ownNode({ class: "android.widget.EditText", "content-desc": "PIN", text: "" }),
    ownNode({ class: "android.widget.EditText", "content-desc": "Comment", password: "true", text: "" })]) {
    assert.throws(() => formField(tree(field), field.$["content-desc"]), /credential field/);
  }
  assert.throws(() => formField(tree(ownNode({ class: "android.widget.EditText", "content-desc": "Price", text: "x".repeat(513) })), "Price"), /clear limit/);
  const calls = [];
  const ctx = { tree: async () => tree(ownNode({ class: "android.widget.EditText", "content-desc": "Password", text: "" })),
    foreground: async () => {}, run: async args => calls.push(args) };
  await assert.rejects(() => setField(ctx, "Password", "FixtureValue123"), /credential field/);
  assert.deepEqual(calls, []);
});

test("generic input clears only its observed bounded field and verifies readback without returning values", async () => {
  const calls = []; let text = "1200";
  const ctx = { packageId: applicationId, tree: async () => ({ hierarchy: { node: [ownNode({ class: "android.widget.EditText", "content-desc": "Price", text })] } }),
    foreground: async () => calls.push("foreground"), run: async args => {
      calls.push(args);
      if (args[2] === "text") text = args[3].replaceAll("%s", " ");
      return "mInputShown=false";
    } };
  const result = await setField(ctx, "Price", "2300");
  assert.equal(result.status, "PASS");
  assert.ok(!JSON.stringify(result).includes("2300"));
  assert.ok(calls.some(args => Array.isArray(args) && JSON.stringify(args) === JSON.stringify(["shell", "input", "keyevent", "123"])));
  assert.ok(calls.some(args => Array.isArray(args) && JSON.stringify(args) === JSON.stringify(["shell", "input", "keyevent", "67", "67", "67", "67"])));
  ctx.run = async () => "";
  await assert.rejects(() => setField(ctx, "Price", "2400"), /readback did not match/);
});

test("scroll stays inside one owned root and rejects keyboard-covered or ambiguous surfaces", async () => {
  const root = ownNode({ bounds: "[0,0][320,700]" });
  root.node = [ownNode({ bounds: "[10,50][310,650]", scrollable: "true" })];
  const parsed = { hierarchy: { node: [root] } };
  assert.deepEqual(scrollGesture(parsed, "down"), [160, 500, 160, 200]);
  assert.deepEqual(scrollGesture(parsed, "up"), [160, 200, 160, 500]);
  assert.throws(() => scrollGesture(parsed, "sideways"), /up or down/);
  assert.throws(() => scrollGesture({ hierarchy: { node: [root, ownNode()] } }, "down"), /one owned UI root/);
  const calls = [];
  const ctx = { packageId: applicationId, tree: async () => parsed, foreground: async () => calls.push("foreground"),
    run: async args => { calls.push(args); return "mInputShown=true"; } };
  await assert.rejects(() => scroll(ctx, "down"), /keyboard before scrolling/);
  assert.ok(!calls.some(args => Array.isArray(args) && args.includes("swipe")));
  calls.length = 0;
  ctx.run = async args => { calls.push(args); return "mInputShown=false"; };
  const result = await scroll(ctx, "down");
  assert.equal(result.status, "PASS");
  assert.ok(calls.some(args => Array.isArray(args) && JSON.stringify(args) === JSON.stringify(["shell", "input", "swipe", "160", "500", "160", "200", "350"])));
  assert.equal(calls.at(-1), "foreground");
});

test("keyboard guard uses current manager state instead of stale IME view or history flags", () => {
  assert.equal(keyboardVisible("history: mInputShown=true\n      mInputShown=false\n  mIsInputViewShown=true"), false);
  assert.equal(keyboardVisible("      mInputShown=true\n  mIsInputViewShown=false"), true);
  assert.equal(keyboardVisible("  mIsInputViewShown=false"), false);
  assert.throws(() => keyboardVisible("mInputShown=true\nmInputShown=false"), /ambiguous/);
  assert.throws(() => keyboardVisible("history: mInputShown=true"), /unavailable/);
});
