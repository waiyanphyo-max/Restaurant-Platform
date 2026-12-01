"use strict";

// SDK 58's Android package refactor constructs absolute globs with path.join.
// tinyglobby expects slash-separated glob syntax. On Windows the resulting
// backslashes escape the pattern and can make the scan stall in a linked
// workspace. Normalize only those generated Android source globs, only in the
// explicitly isolated local-development prebuild process; keep the dependency
// files and production configuration untouched.
function normalizeAndroidGlob(pattern, platform = process.platform) {
  if (Array.isArray(pattern)) return pattern.map(value => normalizeAndroidGlob(value, platform));
  if (platform !== "win32" || typeof pattern !== "string" || !/^[A-Za-z]:\\/.test(pattern) ||
      !/\\android\\app\\src\\(?:debug|main|release)\\java\\/.test(pattern)) return pattern;
  return pattern.replaceAll("\\", "/");
}

function install() {
  if (process.platform !== "win32") return;
  require("../configs/restaurants/local-native-registry.cjs").assertDevelopment(process.env);
  if (!process.env.MOBILE_LOCAL_INTEGRATION_REGISTRY || !process.env.MOBILE_LOCAL_INTEGRATION_DIGEST) {
    throw new Error("Android glob compatibility is restricted to the explicit local native mapping");
  }
  const glob = require("tinyglobby");
  for (const name of ["glob", "globSync"]) {
    const original = glob[name];
    glob[name] = (patterns, ...options) => original(normalizeAndroidGlob(patterns), ...options);
  }
}

module.exports = { normalizeAndroidGlob, install };
// Loaded with node --require only by the local Android prebuild command.
if (module.parent?.id === "internal/preload") install();
