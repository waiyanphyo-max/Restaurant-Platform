"use strict";

// The existing local stack and shared mobile sources remain authoritative.
// Native generation is confined to a new ignored directory; no active android/
// directory, .env, provider JSON, signing file or developer data is modified.
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { PURPOSE, hash, sourceRegistry, localFile } = require("../configs/restaurants/local-native-registry.cjs");
const ROOT = path.resolve(__dirname, "..");
const WORK = path.join(ROOT, ".local-integration");
const BUILDS = path.join(WORK, "android");
const kinds = ["operations", "customer"];
const readJson = file => JSON.parse(fs.readFileSync(file, "utf8"));
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", { flag: "wx", mode: 0o600 });
const authInputs = ["MOBILE_LOCAL_AUTH_HTTPS", "MOBILE_LOCAL_AUTH_CA_SHA256", "EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];

function childEnvironment(input = process.env) {
  const env = {};
  for (const name of ["SystemRoot", "WINDIR", "ComSpec", "PATH", "PATHEXT", "TEMP", "TMP", "USERPROFILE", "LOCALAPPDATA", "APPDATA",
    "JAVA_HOME", "ANDROID_HOME", "ANDROID_SDK_ROOT", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE", "OS", ...authInputs]) {
    if (input[name]) env[name] = input[name];
  }
  return { ...env, NODE_ENV: "development", MOBILE_ENV: "development", EXPO_NO_DOTENV: "1", EXPO_OFFLINE: "1",
    EXPO_NO_TELEMETRY: "1", CI: "1", OPERATIONS_NOTIFICATIONS_ENABLED: "false", CUSTOMER_NOTIFICATIONS_ENABLED: "false" };
}

async function jsonGet(url, fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(url, { redirect: "error", signal: globalThis.AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Local API identity verification failed; start the existing local:up runner");
  return response.json();
}

async function bind({ fetchImpl = globalThis.fetch } = {}) {
  const source = sourceRegistry();
  const tenants = [];
  for (const [index, item] of source.tenants.entries()) {
    const [branding, menu] = await Promise.all([
      jsonGet(`http://127.0.0.1:8080/api/v1/public/restaurants/${item.restaurantId}/branding`, fetchImpl),
      jsonGet(`http://127.0.0.1:8080/api/v1/public/restaurants/${item.restaurantId}/menu`, fetchImpl)
    ]);
    if (branding.restaurantId !== item.restaurantId || menu.restaurantId !== item.restaurantId || !branding.palette) {
      throw new Error("Local server identities differ from the disposable Guest registry");
    }
    tenants.push({ fixtureSlug: `restaurant-${index === 0 ? "a" : "b"}`, restaurantId: item.restaurantId, slug: item.slug,
      name: item.branding.displayName, palette: branding.palette });
  }
  const mapping = { schemaVersion: 1, purpose: PURPOSE, sourceRegistrySha256: source.sha256, tenants };
  const bytes = JSON.stringify(mapping, null, 2) + "\n";
  const sha256 = hash(bytes);
  const filename = path.join(WORK, `native-registry-${sha256.slice(0, 16)}.json`);
  if (fs.existsSync(filename)) {
    if (hash(fs.readFileSync(localFile(filename))) !== sha256) throw new Error("Existing native mapping path differs; no overwrite performed");
  } else fs.writeFileSync(filename, bytes, { flag: "wx", mode: 0o600 });
  return { status: "PASS", acceptanceClass: "local-native-build-binding", filename, sha256,
    tenants: tenants.map(item => ({ ...item, applicationIds: Object.fromEntries(kinds.map(kind =>
      [kind, `dev.restaurantplatform.local.t${item.restaurantId.replaceAll("-", "")}.${kind}.dev`])) })),
    boundary: "Live public Spring identities verified. New disposable debug packages; no existing fixture or real package rebound. Not installed acceptance." };
}

function resolve(filename, digest, slug, kind, input = process.env) {
  if (!kinds.includes(kind)) throw new Error("Android app must be operations or customer");
  if ((input.MOBILE_ENV && input.MOBILE_ENV !== "development") ||
      ["EAS_BUILD", "EAS_BUILD_PROFILE", "EAS_BUILD_PROJECT_ID", "EAS_BUILD_GIT_COMMIT_HASH", "MOBILE_EXPECTED_FINGERPRINT"].some(key => Boolean(input[key]))) {
    throw new Error("Local Android commands reject staging, production and EAS/release inputs");
  }
  const env = { ...childEnvironment(input), RESTAURANT_SLUG: slug, MOBILE_LOCAL_INTEGRATION_REGISTRY: filename,
    MOBILE_LOCAL_INTEGRATION_DIGEST: digest };
  const app = require(path.join(ROOT, "apps", `${kind}-mobile`, "app.config.js"));
  const config = app.inspect(env);
  if (!config.extra.release.fixture || config.extra.release.environment !== "development" || config.extra.features.notificationsEnabled) {
    throw new Error("Local Android workflow permits explicitly labelled notification-disabled development fixtures only");
  }
  return { config, env, release: { ...config.extra.release, artifactType: "apk" } };
}

function copySource(source, destination) {
  fs.cpSync(source, destination, { recursive: true, errorOnExist: true, force: false, filter: item => {
    const name = path.basename(item);
    if (fs.lstatSync(item).isSymbolicLink()) return false;
    return !["node_modules", "android", "ios", ".expo", ".next", ".gradle", ".kotlin", "build", "dist-starter", "dist-local", ".git", ".local-integration"].includes(name) &&
      !name.startsWith(".env") && !/google-services|\.keystore$|\.jks$|\.apk$|\.aab$|\.log$/.test(name);
  } });
}

function execute(file, args, { cwd, env, log, timeout = 1800000 }) {
  return new Promise((accept, reject) => {
    const output = fs.createWriteStream(log, { flags: "w", fd: fs.openSync(log, "wx", 0o600) });
    const processHandle = spawn(file, args, { cwd, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const stop = () => {
      if (processHandle.exitCode !== null) return;
      if (process.platform === "win32") spawn("taskkill.exe", ["/PID", String(processHandle.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
      else processHandle.kill();
    };
    process.once("SIGINT", stop); process.once("SIGTERM", stop);
    const cleanup = () => { globalThis.clearTimeout(timer); process.removeListener("SIGINT", stop); process.removeListener("SIGTERM", stop); };
    const timer = globalThis.setTimeout(() => { stop(); reject(new Error("Local Android command timed out; inspect its ignored log")); }, timeout);
    processHandle.stdout.pipe(output, { end: false }); processHandle.stderr.pipe(output, { end: false });
    output.once("error", error => { cleanup(); stop(); reject(error); });
    processHandle.once("error", error => { cleanup(); output.end(() => reject(error)); });
    processHandle.once("close", code => { cleanup(); output.end(() => accept(code)); });
  });
}

async function prepare(filename, digest, slug, kind, input = process.env) {
  const selected = resolve(filename, digest, slug, kind, input);
  fs.mkdirSync(BUILDS, { recursive: true });
  if (fs.realpathSync(BUILDS) !== BUILDS) throw new Error("Local Android build directory must not traverse a symlink");
  const directory = fs.mkdtempSync(path.join(BUILDS, `${kind}-`));
  const appDirectory = path.join(directory, "apps", `${kind}-mobile`);
  save(path.join(directory, "owner.json"), { purpose: PURPOSE, root: ROOT, directory, kind, release: selected.release });
  for (const name of ["package.json", "package-lock.json", "tsconfig.base.json"]) fs.copyFileSync(path.join(ROOT, name), path.join(directory, name));
  copySource(path.join(ROOT, "configs"), path.join(directory, "configs"));
  copySource(path.join(ROOT, "packages"), path.join(directory, "packages"));
  copySource(path.join(ROOT, "apps", `${kind}-mobile`), appDirectory);
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(directory, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  const workspaceDependencies = path.join(ROOT, "apps", `${kind}-mobile`, "node_modules");
  if (fs.existsSync(workspaceDependencies)) fs.symlinkSync(workspaceDependencies, path.join(appDirectory, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  // Only public build inputs are persisted; no server/service/secret/signing key.
  save(path.join(directory, "build-inputs.json"), selected.env);
  save(path.join(directory, "expo-config.json"), selected.config);
  if (selected.env.MOBILE_LOCAL_AUTH_HTTPS === "true") {
    const publicCa = path.join(WORK, "auth-https/ca.crt");
    if (hash(fs.readFileSync(localFile(publicCa))) !== selected.env.MOBILE_LOCAL_AUTH_CA_SHA256) throw new Error("Local Auth public CA changed");
    const isolatedCa = path.join(directory, ".local-integration/auth-https");
    fs.mkdirSync(isolatedCa, { recursive: true });
    fs.copyFileSync(publicCa, path.join(isolatedCa, "ca.crt"));
  }
  const code = await execute(process.execPath, ["--require", path.join(ROOT, "scripts/local-android-glob.cjs"), path.join(ROOT, "node_modules/expo/bin/cli"), "prebuild", "--platform", "android", "--no-install",
    "--template", path.join(ROOT, "node_modules/expo/template.tgz")], {
    cwd: appDirectory, env: selected.env, log: path.join(directory, "prebuild.log")
  });
  if (code !== 0) return { status: "BLOCKED", step: "ISOLATED_PREBUILD", code, directory,
    boundary: "Active native projects preserved; inspect ignored prebuild.log. No APK or installed acceptance." };
  const native = path.join(appDirectory, "android");
  const gradle = fs.readFileSync(path.join(native, "app/build.gradle"), "utf8");
  if (!gradle.includes(`applicationId '${selected.release.applicationId}'`) && !gradle.includes(`applicationId "${selected.release.applicationId}"`)) {
    throw new Error("Generated native package does not match the reviewed local binding");
  }
  const sdk = selected.env.ANDROID_HOME || selected.env.ANDROID_SDK_ROOT || path.join(input.LOCALAPPDATA || "", "Android/Sdk");
  if (!path.isAbsolute(sdk) || !fs.existsSync(path.join(sdk, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb"))) {
    throw new Error("Existing Android SDK is unavailable; no SDK installation attempted");
  }
  fs.writeFileSync(path.join(native, "local.properties"), `sdk.dir=${sdk.replaceAll("\\", "/")}\n`);
  const assets = path.join(native, "app/src/main/assets"); fs.mkdirSync(assets, { recursive: true });
  save(path.join(assets, "app.config"), selected.config);
  return { status: "PASS", step: "ISOLATED_PREBUILD", directory, appDirectory, release: selected.release,
    notifications: "DISABLED_DEVELOPMENT_FIXTURE_ONLY", installedAcceptance: "NOT RUN", metroRequired: true };
}

function ownedBuild(filename) {
  const directory = path.resolve(filename);
  if (!path.isAbsolute(filename) || !directory.startsWith(BUILDS + path.sep) || fs.realpathSync(directory) !== directory) throw new Error("Expected an owned isolated Android directory");
  const owner = readJson(path.join(directory, "owner.json"));
  if (owner.purpose !== PURPOSE || owner.root !== ROOT || owner.directory !== directory || !kinds.includes(owner.kind) ||
      owner.release.environment !== "development" || !owner.release.applicationId.startsWith("dev.restaurantplatform.local.t") ||
      owner.release.firebase || !owner.release.fixture) throw new Error("Isolated Android ownership/release boundary mismatch");
  const env = readJson(path.join(directory, "build-inputs.json"));
  const selected = resolve(env.MOBILE_LOCAL_INTEGRATION_REGISTRY, env.MOBILE_LOCAL_INTEGRATION_DIGEST,
    owner.release.restaurantSlug, owner.kind, env);
  if (JSON.stringify(selected.release) !== JSON.stringify(owner.release)) throw new Error("Local Android build inputs changed; prepare a new isolated directory");
  return { directory, owner, env: selected.env, native: path.join(directory, "apps", `${owner.kind}-mobile`, "android") };
}

async function build(filename, { resolveBuildDependencies = false, architecture, resume = false } = {}) {
  if (architecture && !["arm64-v8a", "armeabi-v7a", "x86", "x86_64"].includes(architecture)) throw new Error("Unsupported development Android architecture");
  const { directory, owner, env, native } = ownedBuild(filename);
  if (fs.existsSync(path.join(directory, "build-result.json"))) throw new Error("This isolated directory already has a verified debug APK");
  const log = path.join(directory, resume ? `build-resume-${Date.now()}.log` : resolveBuildDependencies ? "build-dependencies.log" : "build.log");
  if (fs.existsSync(log)) throw new Error("This build mode was already attempted; use --resume to retain logs and reuse only this owned build's outputs");
  const args = [...(resolveBuildDependencies ? [] : ["--offline"]), "--no-daemon", "--max-workers=2",
    ...(architecture ? [`-PreactNativeArchitectures=${architecture}`] : []), ":app:assembleDebug"];
  const code = process.platform === "win32"
    ? await execute("pwsh.exe", ["-NoProfile", "-NonInteractive", "-Command",
      `& ./gradlew.bat ${args.join(" ")}; exit $LASTEXITCODE`], { cwd: native, env, log, timeout: 60 * 60 * 1000 })
    : await execute(path.join(native, "gradlew"), args, { cwd: native, env, log, timeout: 60 * 60 * 1000 });
  if (code !== 0) return { status: "BLOCKED", step: "GRADLE_DEBUG", code, directory,
    dependencyResolution: resolveBuildDependencies ? "NORMAL_GRADLE_BUILD_DEPENDENCIES" : "OFFLINE_CACHED_ONLY", resumed: resume, log,
    boundary: "Local debug build failed; inspect its ignored log. No cloud build or production signing." };
  const artifact = path.join(native, "app/build/outputs/apk/debug/app-debug.apk");
  const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT || path.join(env.LOCALAPPDATA, "Android/Sdk");
  const aapt = path.join(sdk, "build-tools/37.0.0", process.platform === "win32" ? "aapt2.exe" : "aapt2");
  const previous = process.env.AAPT2; process.env.AAPT2 = aapt;
  try { await require("./verify-android-artifact.cjs").verifyAndroidArtifact(artifact, owner.release); }
  finally { if (previous === undefined) delete process.env.AAPT2; else process.env.AAPT2 = previous; }
  const result = { status: "PASS", step: "VERIFIED_DEBUG_APK", artifact, sha256: hash(fs.readFileSync(artifact)), applicationId: owner.release.applicationId,
    notifications: "DISABLED_DEVELOPMENT_FIXTURE_ONLY", installedAcceptance: "NOT RUN", metroRequired: true,
    architectures: architecture ? [architecture] : "TEMPLATE_DEFAULTS", resumed: resume, log };
  save(path.join(directory, "build-result.json"), result);
  return result;
}

async function install(filename, serial, { resume = false } = {}) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(serial || "")) throw new Error("Supply the exact authorized adb device serial");
  const { directory, owner, env } = ownedBuild(filename);
  const result = readJson(path.join(directory, "build-result.json"));
  const expected = path.join(directory, "apps", `${owner.kind}-mobile/android/app/build/outputs/apk/debug/app-debug.apk`);
  if (result.status !== "PASS" || result.artifact !== expected || hash(fs.readFileSync(expected)) !== result.sha256) throw new Error("Verified local debug APK changed");
  const sdk = env.ANDROID_HOME || env.ANDROID_SDK_ROOT || path.join(env.LOCALAPPDATA, "Android/Sdk");
  const adb = path.join(sdk, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
  const logs = resume ? fs.mkdtempSync(path.join(directory, "install-attempt-")) : directory;
  const run = async (label, args, { allowMissing = false } = {}) => {
    const log = path.join(logs, `${label}.log`);
    const code = await execute(adb, ["-s", serial, ...args], { cwd: ROOT, env, log, timeout: 120000 });
    if (code !== 0 && !(allowMissing && code === 1)) throw new Error(`Authorized-device ${label} failed; inspect its ignored log`);
    return fs.readFileSync(log, "utf8");
  };
  if ((await run("device", ["get-state"])).trim() !== "device") throw new Error("The explicit Android device is not authorized/online");
  let skippedVerifiedInstall = false;
  if (resume) {
    const installed = installedPackagePath(await run("existing-path", ["shell", "pm", "path", owner.release.applicationId], { allowMissing: true }));
    if (installed) {
      verifyInstalledApkSha(await run("existing-hash", ["shell", "toybox", "sha256sum", installed]), result.sha256);
      skippedVerifiedInstall = true;
    }
  }
  if (!skippedVerifiedInstall) await run("install", ["install", "--no-streaming", expected]); // No -r: never replace an existing installed identity.
  await run("api-reverse", ["reverse", "tcp:8080", "tcp:8080"]);
  const port = metroPort(owner.kind);
  await run("metro-reverse", ["reverse", `tcp:${port}`, `tcp:${port}`]);
  if (/^http:\/\/uxi13b-[ab]-[a-f0-9-]{36}\.localhost:3000$/.test(owner.release.guestBaseUrl ?? "")) {
    await run("guest-reverse", ["reverse", "tcp:3000", "tcp:3000"]);
  }
  if (env.MOBILE_LOCAL_AUTH_HTTPS === "true") await run("auth-reverse", ["reverse", "tcp:54431", "tcp:54431"]);
  if (!installedPackagePath(await run("identity", ["shell", "pm", "path", owner.release.applicationId]))) throw new Error("Installed package path could not be confirmed");
  const launch = await run("launch", developmentLaunchArguments(owner.release));
  if (/Error:|Exception|does not exist|unable to resolve/i.test(launch)) throw new Error("Installed package activity did not launch");
  return { status: "PASS", step: "DEBUG_INSTALL_AND_LAUNCH_COMMANDS", applicationId: owner.release.applicationId, resumed: resume, logs, skippedVerifiedInstall,
    boundary: "Package path and exact local development-client launch commands succeeded. UI/Auth/business/device/provider acceptance still requires observation." };
}

function installedPackagePath(output) {
  const value = output.trim();
  if (!value) return null;
  const match = /^package:(\/data\/app\/[A-Za-z0-9_/.+=~-]+\/base\.apk)$/.exec(value);
  if (!match) throw new Error("Expected exactly one owned monolithic installed base APK; no replacement attempted");
  return match[1];
}

function verifyInstalledApkSha(output, expected) {
  const actual = /^([a-f0-9]{64})\s+\/data\/app\/[^\s]+\/base\.apk\s*$/i.exec(output.trim())?.[1];
  if (!/^[a-f0-9]{64}$/.test(expected || "") || actual !== expected) {
    throw new Error("Existing installed APK differs from the verified build; no replacement or data reset attempted");
  }
}

function developmentClientUrl(release) {
  if (release.environment !== "development" || !["operations", "customer"].includes(release.appKind) ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(release.restaurantId || "") ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(release.restaurantSlug || "") ||
      release.applicationId !== `dev.restaurantplatform.local.t${release.restaurantId.replaceAll("-", "")}.${release.appKind}.dev` ||
      release.scheme !== `rp-${release.restaurantSlug}-${release.appKind}-development`) {
    throw new Error("Development-client launch requires the exact disposable local package/scheme binding");
  }
  return `${release.scheme}://expo-development-client/?url=${encodeURIComponent(`http://127.0.0.1:${metroPort(release.appKind)}`)}`;
}

function developmentLaunchArguments(release) {
  return ["shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", developmentClientUrl(release), "-n", `${release.applicationId}/.MainActivity`];
}

function metroPort(kind) {
  if (kind === "operations") return 8081;
  if (kind === "customer") return 8082;
  throw new Error("Local Metro app kind must be operations or customer");
}

async function metro(filename) {
  const { directory, owner, env } = ownedBuild(filename);
  const log = path.join(directory, `metro-${Date.now()}.log`);
  console.log(`Serving the exact isolated development build on loopback Metro port ${metroPort(owner.kind)}. Ctrl+C stops this owned child.`);
  const code = await execute(process.execPath, [path.join(ROOT, "node_modules/expo/bin/cli"), "start", ...metroArguments(owner.kind)], {
    cwd: path.join(directory, "apps", `${owner.kind}-mobile`), env, log, timeout: 12 * 60 * 60 * 1000
  });
  return { status: code === 0 ? "PASS" : "BLOCKED", step: "LOCAL_METRO_STOPPED", code, directory, boundary: "Metro execution is not installed-device acceptance." };
}

function metroArguments(kind) {
  // SDK 58 treats the --offline CLI flag as a LAN host selector. Offline network
  // behavior is already selected by EXPO_OFFLINE=1 in the isolated environment.
  return ["--dev-client", "--localhost", "--port", String(metroPort(kind)), "--max-workers", "2"];
}

async function main(args) {
  const [mode, ...rest] = args;
  if (mode === "bind" && rest.length === 0) return bind();
  if (["resolve", "prepare"].includes(mode) && rest.length === 5 && rest[4] === "--notifications-disabled") {
    if (mode === "prepare") return prepare(...rest.slice(0, 4));
    const selected = resolve(...rest.slice(0, 4));
    return { status: "PASS", release: selected.release, notifications: "DISABLED_DEVELOPMENT_FIXTURE_ONLY", installedAcceptance: "NOT RUN" };
  }
  if (mode === "build" && rest.length >= 1 && rest.length <= 4 && rest.slice(1).every(value =>
    ["--resolve-build-dependencies", "--resume"].includes(value) || /^--abi=(arm64-v8a|armeabi-v7a|x86|x86_64)$/.test(value))) {
    return build(rest[0], { resolveBuildDependencies: rest.includes("--resolve-build-dependencies"),
      architecture: rest.find(value => value.startsWith("--abi="))?.slice(6), resume: rest.includes("--resume") });
  }
  if (mode === "install" && (rest.length === 2 || (rest.length === 3 && rest[2] === "--resume"))) {
    return install(rest[0], rest[1], { resume: rest.length === 3 });
  }
  if (mode === "metro" && rest.length === 1) return metro(rest[0]);
  throw new Error("Usage: local-android bind | resolve|prepare <absolute-registry.json> <sha256> <actual-slug> <operations|customer> --notifications-disabled | build <absolute-isolated-directory> [--resolve-build-dependencies] [--resume] [--abi=arm64-v8a|armeabi-v7a|x86|x86_64] | install <absolute-isolated-directory> <authorized-adb-serial> [--resume] | metro <absolute-isolated-directory>");
}

module.exports = { bind, childEnvironment, resolve, copySource, ownedBuild, prepare, build, install, installedPackagePath, verifyInstalledApkSha, developmentClientUrl, developmentLaunchArguments, metro, metroArguments, metroPort, main };
if (require.main === module) main(process.argv.slice(2)).then(value => { console.log(JSON.stringify(value, null, 2));
  if (value.status !== "PASS") process.exitCode = 1;
}).catch(() => { console.error("Local Android workflow blocked. Check the exact command, owned disposable mapping, public development Auth inputs and ignored command logs. No credentials were printed."); process.exitCode = 1; });
