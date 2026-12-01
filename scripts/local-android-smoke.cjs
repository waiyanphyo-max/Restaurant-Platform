"use strict";

// Bounded diagnostics for one verified disposable debug package on an explicitly
// selected, already-authorized device. Never dumps another app's UI or logs.
const fs = require("node:fs");
const path = require("node:path");
const { Buffer } = require("node:buffer");
const { spawn } = require("node:child_process");
const { createHash, randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { parseStringPromise, Builder } = require("xml2js");
const { metroPort, developmentClientUrl } = require("./local-android.cjs");
const ROOT = path.resolve(__dirname, "..");
const PACKAGE = /^dev\.restaurantplatform\.local\.t[0-9a-f]{32}\.(operations|customer)\.dev$/;

function checkedSerial(value) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(value || "")) throw new Error("Supply the exact authorized Android serial");
  return value;
}
function foregroundPackage(activity, window) {
  const resumed = activity.split(/\r?\n/).filter(line => /^\s*(?:topResumedActivity|mResumedActivity|ResumedActivity)\s*[:=]/.test(line));
  const focus = window.split(/\r?\n/).filter(line => /^\s*mCurrentFocus\s*=/.test(line));
  const extract = line => line.match(/\s([a-zA-Z][a-zA-Z0-9_.]+)\/[a-zA-Z0-9_.$]+(?:\s|})/)?.[1];
  const active = [...resumed, ...focus].map(extract);
  if (!resumed.length || !focus.length || active.some(value => !value) || new Set(active).size !== 1) throw new Error("Owned package is not the sole resumed and focused app");
  return active[0];
}
async function requireForeground(run, packageId) {
  const activity = (await run(["shell", "dumpsys", "activity", "activities"])).toString();
  // Android 36 places mCurrentFocus under displays; the windows subsection has
  // no focus record. Still require both resumed activity and exact window focus.
  const window = (await run(["shell", "dumpsys", "window", "displays"])).toString();
  if (foregroundPackage(activity, window) !== packageId) throw new Error("Owned fixture must be foreground before UI diagnostics/input");
}
function redact(value) {
  return value.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[JWT redacted]")
    .replace(/\bsb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[provider key redacted]")
    .replace(/\b(?:Bearer|Basic)\s+[^\s"'<>]+/gi, "[authorization redacted]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[synthetic email]")
    .replace(/((?:password|refresh_token|access_token|api[_-]?key|authorization)["']?\s*[:=]\s*)[^\s,}]+/gi, "$1[redacted]");
}
function redactLog(value) {
  return value.split(/\r?\n/).map(line => /password|refresh_token|access_token|authorization|sb_secret_/i.test(line)
    ? "[sensitive app diagnostic omitted]" : redact(line)).join("\n");
}
function ownedNodes(nodes, applicationId) {
  return (nodes || []).flatMap(node => {
    const children = ownedNodes(node.node, applicationId);
    if (node.$?.package !== applicationId) return children;
    return [{ $: node.$, ...(children.length ? { node: children } : {}) }];
  });
}
function allNodes(nodes) {
  return (nodes || []).flatMap(node => [node, ...allNodes(node.node)]);
}
function nodeCenter(node) {
  const [left, top, right, bottom] = nodeBounds(node);
  return [Math.floor((left + right) / 2), Math.floor((top + bottom) / 2)];
}
function nodeBounds(node) {
  const bounds = node?.$?.bounds?.match(/^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/)?.slice(1).map(Number);
  if (!bounds || bounds[2] <= bounds[0] || bounds[3] <= bounds[1]) throw new Error("Accessible control has invalid screen bounds");
  return bounds;
}
function adbFailureMessage(stderr) {
  return /INJECT_EVENTS/.test(stderr)
    ? "Device denied ADB input injection (INJECT_EVENTS); operator review is required; no device settings changed"
    : "Owned Android diagnostic command failed";
}
function command(file, args, { env, timeout = 30000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const chunks = []; let length = 0, errorTail = "";
    const timer = globalThis.setTimeout(() => { child.kill(); reject(new Error("Owned Android diagnostic timed out")); }, timeout);
    child.stdout.on("data", chunk => { length += chunk.length; if (length > 20 * 1024 * 1024) { child.kill(); reject(new Error("Owned Android diagnostic exceeded its output bound")); } else chunks.push(chunk); });
    // Device/SDK errors and all input arguments stay private, including credentials.
    child.stderr.on("data", chunk => { errorTail = (errorTail + chunk.toString()).slice(-4096); });
    child.once("error", () => { globalThis.clearTimeout(timer); reject(new Error("Existing ADB executable unavailable")); });
    child.once("close", code => { globalThis.clearTimeout(timer); if (code) reject(new Error(adbFailureMessage(errorTail))); else resolve(Buffer.concat(chunks)); });
  });
}
async function context(directory, serial) {
  checkedSerial(serial);
  const selected = require("./local-android.cjs").ownedBuild(directory);
  const { owner, env } = selected;
  if (!PACKAGE.test(owner.release.applicationId) || owner.release.apiBaseUrl !== "http://127.0.0.1:8080") throw new Error("Smoke requires the disposable ADB-reverse development binding");
  const result = JSON.parse(fs.readFileSync(path.join(directory, "build-result.json"), "utf8"));
  if (result.status !== "PASS" || result.applicationId !== owner.release.applicationId || !/^[a-f0-9]{64}$/.test(result.sha256)) throw new Error("Smoke requires a verified debug APK result");
  const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT || path.join(env.LOCALAPPDATA, "Android/Sdk");
  const adb = path.join(sdk, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
  const run = args => command(adb, ["-s", serial, ...args], { env });
  const state = (await run(["get-state"])).toString().trim();
  if (state !== "device") throw new Error("Explicit Android device is not authorized/online");
  const packageId = owner.release.applicationId;
  const paths = (await run(["shell", "pm", "path", packageId])).toString().trim().split(/\r?\n/);
  if (paths.length !== 1 || !/^package:\/[A-Za-z0-9_/.+=~-]+\/base\.apk$/.test(paths[0])) throw new Error("Expected one installed owned debug base APK");
  const installed = paths[0].slice("package:".length);
  const digest = (await run(["shell", "toybox", "sha256sum", installed])).toString().trim().split(/\s+/)[0];
  if (digest !== result.sha256) throw new Error("Installed APK differs from the reviewed local build artifact");
  const debug = (await run(["shell", "run-as", packageId, "pwd"])).toString().trim();
  if (!debug.endsWith(`/${packageId}`)) throw new Error("Installed fixture is not accessible through Android's debug-only run-as boundary");
  const foreground = () => requireForeground(run, packageId);
  const tree = async () => {
    await foreground();
    const remote = `/data/local/tmp/uxi14-${randomUUID()}.xml`;
    let raw;
    try {
      await run(["shell", "uiautomator", "dump", "--compressed", remote]);
      raw = (await run(["exec-out", "cat", remote])).toString();
    } finally { await run(["shell", "rm", "-f", remote]); }
    await foreground();
    const parsed = await parseStringPromise(raw);
    const nodes = ownedNodes(parsed.hierarchy?.node, packageId);
    if (!nodes.length) throw new Error("No owned app nodes were observed; no foreign UI dump retained");
    return { hierarchy: { $: parsed.hierarchy.$, node: nodes } };
  };
  return { ...selected, serial, packageId, run, foreground, tree, artifactSha256: digest };
}
async function tapLabel(ctx, label) {
  if (typeof label !== "string" || !label || label.length > 150 || /[\r\n]/.test(label)) throw new Error("Supply one exact visible accessible control label");
  const parsed = await ctx.tree();
  let matches = allNodes(parsed.hierarchy.node).filter(node => node.$.enabled === "true" &&
    (node.$.text === label || node.$["content-desc"] === label));
  const clickable = matches.filter(node => node.$.clickable === "true");
  if (clickable.length) matches = clickable;
  if (matches.length !== 1) throw new Error("Exact accessible label is absent or ambiguous; no tap sent");
  await ctx.foreground();
  await ctx.run(["shell", "input", "tap", ...nodeCenter(matches[0]).map(String)]);
}
function checkedFormValue(value) {
  // A runtime-palette field needs one literal leading '#'. Escape that single
  // shell comment character only for the exact canonical color grammar; every
  // other value retains the stricter ordinary synthetic-text allowlist.
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)) return `\\${value}`;
  // input text treats %s as a space. Reject literal percent and every host or
  // Android-shell metacharacter before encoding the bounded synthetic value.
  if (typeof value !== "string" || !value.length || value.length > 160 || !/^[A-Za-z0-9 .,_@+:/-]+$/.test(value)) {
    throw new Error("Use a bounded synthetic ASCII form value without shell metacharacters");
  }
  if (value.includes("@") && !/^[A-Za-z0-9._+-]+@example\.test$/.test(value)) {
    throw new Error("Generic form input permits only synthetic example.test email addresses");
  }
  return value.replaceAll(" ", "%s");
}
function formField(parsed, label) {
  if (typeof label !== "string" || !label || label.length > 150 || /[\r\n]/.test(label)) throw new Error("Supply one exact accessible form-field label");
  const matches = allNodes(parsed.hierarchy.node).filter(node => node.$.class === "android.widget.EditText" &&
    node.$.enabled === "true" && node.$["content-desc"] === label);
  if (matches.length !== 1) throw new Error("Exact enabled form field is absent or ambiguous; no input sent");
  const field = matches[0];
  if (field.$.password === "true" || /password|passcode|secret|token|verification code|\b(?:otp|pin)\b/i.test(label)) {
    throw new Error("Generic form input cannot target a password or credential field");
  }
  if ((field.$.text ?? "").length > 512) throw new Error("Observed form value exceeds the bounded clear limit");
  nodeBounds(field);
  return field;
}
function keyboardVisible(output) {
  // The IME service may retain mIsInputViewShown=true after its window is
  // hidden. InputMethodManager's current mInputShown flag is authoritative;
  // do not match historical/inline flags or OR it with the cached service flag.
  const current = [...output.matchAll(/^\s*mInputShown\s*=\s*(true|false)\b/gm)];
  if (current.length === 1) return current[0][1] === "true";
  if (current.length > 1) throw new Error("Current keyboard visibility is ambiguous; no input gesture sent");
  const fallback = [...output.matchAll(/^\s*mIsInputViewShown\s*=\s*(true|false)\b/gm)];
  if (fallback.length === 1) return fallback[0][1] === "true";
  throw new Error("Current keyboard visibility is unavailable; no input gesture sent");
}
async function setField(ctx, label, value) {
  const encoded = checkedFormValue(value);
  const selected = formField(await ctx.tree(), label);
  const count = (selected.$.text ?? "").length;
  await ctx.foreground();
  await ctx.run(["shell", "input", "tap", ...nodeCenter(selected).map(String)]);
  await ctx.foreground();
  await ctx.run(["shell", "input", "keyevent", "123"]); // Move to end, then bounded DELs.
  if (count) {
    await ctx.foreground();
    await ctx.run(["shell", "input", "keyevent", ...Array(count).fill("67")]);
  }
  await ctx.foreground();
  await ctx.run(["shell", "input", "text", encoded]);
  const observed = formField(await ctx.tree(), label);
  if (observed.$.text !== value) throw new Error("Form input was sent but exact owned-field readback did not match; no save action performed");
  await ctx.foreground();
  if (keyboardVisible((await ctx.run(["shell", "dumpsys", "input_method"])).toString())) {
    await ctx.foreground(); await ctx.run(["shell", "input", "keyevent", "4"]);
  }
  await ctx.foreground();
  return { status: "PASS", acceptanceClass: "owned-synthetic-form-input-readback", applicationId: ctx.packageId,
    boundary: "Exact labelled field input and readback verified; no save, checkout or business action inferred" };
}
function scrollGesture(parsed, direction) {
  if (!["up", "down"].includes(direction)) throw new Error("Scroll direction must be up or down");
  const roots = parsed.hierarchy.node;
  if (roots?.length !== 1) throw new Error("Expected one owned UI root for a bounded scroll");
  const root = nodeBounds(roots[0]);
  const contained = bounds => bounds[0] >= root[0] && bounds[1] >= root[1] && bounds[2] <= root[2] && bounds[3] <= root[3];
  const scrollable = allNodes(roots).filter(node => node.$.scrollable === "true" && node.$.enabled === "true")
    .map(node => nodeBounds(node)).filter(contained).sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]));
  const bounds = scrollable[0] ?? root;
  const [left, top, right, bottom] = bounds;
  if (right - left < 40 || bottom - top < 100) throw new Error("Owned scroll bounds are too small");
  const x = Math.floor((left + right) / 2), upper = Math.ceil(top + (bottom - top) * 0.25), lower = Math.floor(top + (bottom - top) * 0.75);
  // Direction names refer to document movement: down swipes the finger upward.
  return [x, direction === "down" ? lower : upper, x, direction === "down" ? upper : lower];
}
async function scroll(ctx, direction) {
  const parsed = await ctx.tree();
  const gesture = scrollGesture(parsed, direction);
  await ctx.foreground();
  if (keyboardVisible((await ctx.run(["shell", "dumpsys", "input_method"])).toString())) throw new Error("Dismiss the owned form keyboard before scrolling");
  await ctx.foreground();
  await ctx.run(["shell", "input", "swipe", ...gesture.map(String), "350"]);
  await ctx.foreground();
  return { status: "PASS", acceptanceClass: "owned-root-bounded-scroll", applicationId: ctx.packageId,
    boundary: "Foreground scroll gesture sent within owned UI bounds; resulting screen/business acceptance not inferred" };
}
function checkedAccount(fixtures, restaurantId, name) {
  if (fixtures.schemaVersion !== 1 || fixtures.purpose !== "UXI-14 disposable local device acceptance" ||
      !Array.isArray(fixtures.tenants) || !fixtures.tenants.some(tenant => tenant.id === restaurantId) ||
      !["ownerA", "ownerB", "manager", "staff", "driver", "customer", "otherCustomer"].includes(name)) {
    throw new Error("Synthetic account fixtures do not match this installed restaurant");
  }
  const account = fixtures.accounts?.[name];
  if (!account || !/^[A-Za-z0-9._+-]+@example\.test$/.test(account.email || "") ||
      !/^[A-Za-z0-9._!+-]{12,128}$/.test(account.password || "") || !/^[a-f0-9-]{36}$/.test(account.id || "")) {
    throw new Error("Only task-created synthetic example.test credentials with safe ADB input are supported");
  }
  if (name === "ownerA" && fixtures.tenants[0]?.id !== restaurantId || name === "ownerB" && fixtures.tenants[1]?.id !== restaurantId) {
    throw new Error("Synthetic Owner selection belongs to the other fixture tenant");
  }
  return account;
}
function emptySignInField(parsed, label) {
  const matches = allNodes(parsed.hierarchy.node).filter(node => node.$.class === "android.widget.EditText" &&
    node.$.enabled === "true" && node.$["content-desc"] === label);
  // UIAutomator exposes an empty React Native TextInput's hint as `text` on
  // supported Android versions. Customer email intentionally has a different
  // hint from its accessibility label; accept only that source-defined hint.
  const emptyText = ["", label, ...(label === "Email address" ? ["you@example.com"] : [])];
  if (matches.length !== 1 || !emptyText.includes(matches[0].$.text ?? "")) {
    throw new Error("Expected one empty labelled sign-in input; clear the owned form before retrying");
  }
  return matches[0];
}
async function signIn(ctx, name) {
  require("./local-stack.cjs").assertOwned();
  const file = path.join(ROOT, ".local-integration/native-accounts.json");
  if (fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) throw new Error("Expected the owned native synthetic account file");
  const account = checkedAccount(JSON.parse(fs.readFileSync(file, "utf8")), ctx.owner.release.restaurantId, name);
  const field = async (label, secret) => {
    const parsed = await ctx.tree();
    const input = emptySignInField(parsed, label);
    await ctx.foreground();
    await ctx.run(["shell", "input", "tap", ...nodeCenter(input).map(String)]);
    await ctx.foreground();
    // checkedAccount excludes shell metacharacters; values/arguments are never
    // printed, persisted as command logs or passed through a host shell.
    await ctx.run(["shell", "input", "text", secret]);
  };
  await field(ctx.owner.kind === "operations" ? "Email" : "Email address", account.email);
  await field("Password", account.password);
  const keyboard = (await ctx.run(["shell", "dumpsys", "input_method"])).toString();
  if (keyboardVisible(keyboard)) await ctx.run(["shell", "input", "keyevent", "4"]);
  await ctx.foreground(); await tapLabel(ctx, "Sign in");
  await delay(2000); await ctx.foreground();
  return { status: "PASS", acceptanceClass: "synthetic-sign-in-form-submission", applicationId: ctx.packageId,
    accountFixture: name, boundary: "Real labelled UI inputs and Sign in action submitted; inspect resulting UI and backend authorization before recording Auth/membership acceptance" };
}
function developmentLaunchArguments(release, ...unsupportedOrigins) {
  const kind = PACKAGE.exec(release.applicationId)?.[1];
  if (!kind || release.appKind !== kind || release.environment !== "development" || release.fixture !== true ||
      !/^rp-[a-z0-9-]+-(operations|customer)-development$/.test(release.scheme || "") ||
      !release.scheme.endsWith(`-${kind}-development`) || unsupportedOrigins.length) {
    throw new Error("Development launch requires the exact owned package/scheme and fixed loopback Metro origin");
  }
  const target = developmentClientUrl(release);
  return ["shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", target, "-n", `${release.applicationId}/.MainActivity`];
}
async function launch(ctx, restart = false) {
  const args = developmentLaunchArguments(ctx.owner.release);
  if (restart) await ctx.run(["shell", "am", "force-stop", ctx.packageId]);
  const output = (await ctx.run(args)).toString();
  if (/Error:|Exception|does not exist|unable to resolve/i.test(output)) throw new Error("Owned debug activity launch failed");
  await delay(1500); await ctx.foreground();
}
async function capture(ctx, label) {
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(label || "")) throw new Error("Capture label must be a short lowercase filename label");
  const parsed = await ctx.tree();
  if (allNodes(parsed.hierarchy.node).some(node => node.$.class === "android.widget.EditText" &&
      (node.$.password === "true" || /password/i.test(node.$["content-desc"] || "")) && node.$.text &&
      node.$.text !== node.$["content-desc"])) {
    throw new Error("Clear or submit password fields before capturing screenshots/XML");
  }
  await ctx.foreground();
  const png = await ctx.run(["exec-out", "screencap", "-p"]);
  await ctx.foreground();
  if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") throw new Error("Android screenshot was not a PNG");
  const pid = (await ctx.run(["shell", "pidof", "-s", ctx.packageId])).toString().trim();
  if (!/^\d+$/.test(pid)) throw new Error("Owned app process is absent");
  const memory = (await ctx.run(["shell", "dumpsys", "meminfo", ctx.packageId])).toString();
  const logs = redactLog((await ctx.run(["logcat", "-d", `--pid=${pid}`, "-t", "200", "-v", "brief"])).toString());
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const directory = path.join(ctx.directory, "smoke", `${stamp}-${label}`);
  fs.mkdirSync(directory, { recursive: true });
  if (fs.realpathSync(directory) !== directory) throw new Error("Smoke artifact directory must not traverse a symlink");
  const write = (name, data) => fs.writeFileSync(path.join(directory, name), data, { flag: "wx", mode: 0o600 });
  write("screen.png", png);
  // Strip all SystemUI/keyboard/other-package XML before persisting.
  write("ui.xml", new Builder().buildObject(parsed));
  write("memory.txt", memory); write("app-logcat.txt", logs);
  const labels = allNodes(parsed.hierarchy.node).flatMap(node => [node.$.text, node.$["content-desc"]]).filter(Boolean);
  const evidence = { status: "PASS", acceptanceClass: "installed-android-observation-capture", completedAt: new Date().toISOString(),
    appKind: ctx.owner.kind, applicationId: ctx.packageId, restaurantId: ctx.owner.release.restaurantId,
    apiBaseUrl: ctx.owner.release.apiBaseUrl, fingerprint: ctx.owner.release.fingerprint, installedArtifactSha256: ctx.artifactSha256,
    deviceReference: createHash("sha256").update(ctx.serial).digest("hex").slice(0, 12),
    notifications: "DISABLED_DEVELOPMENT_FIXTURE_ONLY", label, artifacts: directory,
    visibleLabels: [...new Set(labels.map(redact))].slice(0, 60),
    memorySummary: memory.split(/\r?\n/).filter(line => /TOTAL PSS:|TOTAL RSS:|^\s*TOTAL\s+\d/.test(line)).map(line => line.trim()),
    boundary: "Exact installed APK/debug identity and foreground UI captured. Business/Auth/accessibility/performance acceptance requires explicit observed assertions; no push acceptance." };
  write("evidence.json", JSON.stringify(evidence, null, 2) + "\n");
  const publicDirectory = path.join(ROOT, "docs/qa/uxi-14"); fs.mkdirSync(publicDirectory, { recursive: true });
  const publicFile = path.join(publicDirectory, `native-${ctx.owner.kind}-${stamp}-${label}.json`);
  fs.writeFileSync(publicFile, JSON.stringify(evidence, null, 2) + "\n", { flag: "wx" });
  return { ...evidence, evidenceFile: publicFile };
}
async function main(args) {
  const [mode, directory, serial, label, value] = args;
  const lengths = { capture: 4, launch: 3, restart: 3, "tap-label": 4, "sign-in": 4, "set-field": 5, scroll: 4 };
  if (!Object.hasOwn(lengths, mode) || args.length !== lengths[mode]) {
    throw new Error("Use local-android-smoke.cjs capture|tap-label|sign-in|scroll <owned-build-directory> <authorized-serial> <label-account-or-direction> | set-field <owned-build-directory> <authorized-serial> <exact-label> <synthetic-ASCII-value> | launch|restart <owned-build-directory> <authorized-serial>");
  }
  const ctx = await context(directory, serial);
  if (mode === "capture") return capture(ctx, label);
  if (mode === "sign-in") return signIn(ctx, label);
  if (mode === "set-field") return setField(ctx, label, value);
  if (mode === "scroll") return scroll(ctx, label);
  if (mode === "tap-label") { await tapLabel(ctx, label); return { status: "PASS", acceptanceClass: "owned-app-exact-label-input", applicationId: ctx.packageId }; }
  await launch(ctx, mode === "restart");
  return { status: "PASS", acceptanceClass: "owned-debug-package-launch", applicationId: ctx.packageId,
    metroOrigin: `http://127.0.0.1:${metroPort(ctx.owner.kind)}`, boundary: "Exact owned development-client scheme/component and fixed per-app loopback Metro launch with strict foreground verified; session/business acceptance not inferred" };
}

module.exports = { checkedSerial, foregroundPackage, requireForeground, developmentLaunchArguments, adbFailureMessage, redact, redactLog, ownedNodes, allNodes, nodeCenter, checkedAccount, emptySignInField, checkedFormValue, formField, keyboardVisible, setField, scrollGesture, scroll, tapLabel, signIn, capture, launch, main };
if (require.main === module) main(process.argv.slice(2)).then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
  console.error(`Owned local Android smoke blocked: ${redact(error.message)}`); process.exitCode = 1;
});
