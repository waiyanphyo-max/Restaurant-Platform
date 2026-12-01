"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { childEnvironment, copySource, ownedBuild, resolve, main, metroArguments, metroPort, developmentClientUrl, developmentLaunchArguments,
  installedPackagePath, verifyInstalledApkSha } = require("./local-android.cjs");
const { normalizeAndroidGlob } = require("./local-android-glob.cjs");

test("Windows SDK Android package refactor globs use slash syntax without broad pattern changes", () => {
  const windows = "C:\\repo\\isolated\\android\\app\\src\\main\\java\\**\\*.@(java|kt)";
  assert.equal(normalizeAndroidGlob(windows, "win32"), "C:/repo/isolated/android/app/src/main/java/**/*.@(java|kt)");
  assert.deepEqual(normalizeAndroidGlob([windows, "**/*.js"], "win32"), ["C:/repo/isolated/android/app/src/main/java/**/*.@(java|kt)", "**/*.js"]);
  assert.equal(normalizeAndroidGlob(windows, "linux"), windows);
  assert.equal(normalizeAndroidGlob("C:\\repo\\other\\**\\*.js", "win32"), "C:\\repo\\other\\**\\*.js");
});

test("actual Expo host resolver keeps Metro on localhost with offline environment isolation", () => {
  const { resolveHostType } = require("../node_modules/@expo/cli/build/src/start/resolveOptions.js");
  for (const [kind, port] of [["operations", 8081], ["customer", 8082]]) {
    const flags = metroArguments(kind);
    const hostOptions = { localhost: flags.includes("--localhost"), offline: flags.includes("--offline") };
    assert.equal(resolveHostType(hostOptions), "localhost");
    assert.equal(metroPort(kind), port);
    assert.equal(flags[flags.indexOf("--port") + 1], String(port));
  }
  assert.throws(() => metroPort("production"), /kind must be operations or customer/);
  assert.equal(childEnvironment({}).EXPO_OFFLINE, "1");
  assert.throws(() => resolveHostType({ localhost: true, offline: true }), /Specify at most one/);
});

test("installed development launch binds the owned package and scheme to fixed loopback Metro", () => {
  const release = { environment: "development", restaurantId: "11111111-1111-4111-8111-111111111111", restaurantSlug: "uxi13b-a-local",
    appKind: "operations", applicationId: "dev.restaurantplatform.local.t11111111111141118111111111111111.operations.dev",
    scheme: "rp-uxi13b-a-local-operations-development" };
  const args = developmentLaunchArguments(release);
  assert.equal(args[args.indexOf("-d") + 1], `${release.scheme}://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081`);
  assert.equal(args[args.indexOf("-n") + 1], `${release.applicationId}/.MainActivity`);
  const customer = { ...release, appKind: "customer", applicationId: release.applicationId.replace("operations", "customer"), scheme: release.scheme.replace("operations", "customer") };
  assert.equal(developmentClientUrl(customer), `${customer.scheme}://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8082`);
  for (const invalid of [{ ...release, environment: "production" }, { ...release, applicationId: "com.real.app" }, { ...release, scheme: "https" }]) {
    assert.throws(() => developmentLaunchArguments(invalid), /exact disposable local package\/scheme/);
  }
});

test("installation resume accepts only one exact-hash base APK and preserves absent/mismatch gates", () => {
  const apk = "/data/app/~~opaque/dev.restaurantplatform.local.t11111111111141118111111111111111.customer.dev-opaque/base.apk";
  const expected = "a".repeat(64);
  assert.equal(installedPackagePath("\n"), null);
  assert.equal(installedPackagePath(`package:${apk}\r\n`), apk);
  verifyInstalledApkSha(`${expected}  ${apk}\n`, expected);
  assert.throws(() => verifyInstalledApkSha(`${"b".repeat(64)}  ${apk}`, expected), /no replacement or data reset/);
  assert.throws(() => verifyInstalledApkSha("permission denied", expected), /no replacement or data reset/);
  assert.throws(() => installedPackagePath(`package:${apk}\npackage:/data/app/other/split.apk`), /exactly one/);
  assert.throws(() => installedPackagePath("Error: package manager unavailable"), /exactly one/);
});

test("isolated Android environment excludes server secrets, provider files and release settings", () => {
  const env = childEnvironment({ PATH: "tools", SystemRoot: "Windows", SUPABASE_SERVICE_ROLE_KEY: "must-not-copy",
    SPRING_DATASOURCE_PASSWORD: "must-not-copy", EAS_BUILD: "true", MOBILE_EXPECTED_FINGERPRINT: "release",
    OPERATIONS_GOOGLE_SERVICES_FILE: "private.json", CUSTOMER_GOOGLE_MAPS_ANDROID_API_KEY: "private-key",
    EXPO_PUBLIC_SUPABASE_URL: "https://127.0.0.1:54431", EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_public" });
  assert.equal(env.EXPO_PUBLIC_SUPABASE_URL, "https://127.0.0.1:54431");
  assert.equal(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "sb_publishable_public");
  for (const name of ["SUPABASE_SERVICE_ROLE_KEY", "SPRING_DATASOURCE_PASSWORD", "EAS_BUILD", "MOBILE_EXPECTED_FINGERPRINT",
    "OPERATIONS_GOOGLE_SERVICES_FILE", "CUSTOMER_GOOGLE_MAPS_ANDROID_API_KEY"]) assert.equal(env[name], undefined);
  assert.equal(env.NODE_ENV, "development");
  assert.equal(env.EXPO_NO_DOTENV, "1");
  assert.equal(env.OPERATIONS_NOTIFICATIONS_ENABLED, "false");
});

test("isolated source copy preserves active native/provider files without copying them", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "local-android-copy-"));
  const source = path.join(directory, "source"); const destination = path.join(directory, "destination");
  fs.mkdirSync(path.join(source, "android"), { recursive: true });
  fs.writeFileSync(path.join(source, "android/build.gradle"), "real-native-identity");
  for (const file of ["app.config.js", ".env", ".env.local", "google-services.json", "release.jks"]) fs.writeFileSync(path.join(source, file), file);
  try {
    copySource(source, destination);
    assert.deepEqual(fs.readdirSync(destination), ["app.config.js"]);
    assert.equal(fs.readFileSync(path.join(source, "android/build.gradle"), "utf8"), "real-native-identity");
  } finally {
    fs.unlinkSync(path.join(destination, "app.config.js")); fs.rmdirSync(destination);
    for (const file of ["app.config.js", ".env", ".env.local", "google-services.json", "release.jks"]) fs.unlinkSync(path.join(source, file));
    fs.unlinkSync(path.join(source, "android/build.gradle")); fs.rmdirSync(path.join(source, "android")); fs.rmdirSync(source); fs.rmdirSync(directory);
  }
});

test("build/install reject active native paths and ambiguous or unlabelled commands", async () => {
  assert.throws(() => ownedBuild(path.resolve(__dirname, "../apps/operations-mobile/android")), /owned isolated Android directory/);
  await assert.rejects(() => main(["prepare", "mapping.json", "digest", "slug", "operations"]), /Usage/);
  await assert.rejects(() => main(["release"]), /Usage/);
  for (const input of [{ MOBILE_ENV: "production" }, { MOBILE_ENV: "staging" }, { EAS_BUILD: "true" }, { EAS_BUILD_PROFILE: "development" }]) {
    assert.throws(() => resolve("missing.json", "digest", "slug", "operations", input), /reject staging, production and EAS/);
  }
});
